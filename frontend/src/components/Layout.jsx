import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import api from "../api/axios";

const linkClass = ({ isActive }) =>
    `group relative flex items-center justify-between rounded-[6px] px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
        isActive
            ? "bg-white/[0.10] text-white"
            : "text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-200"
    }`;

export default function Layout() {
    const navigate = useNavigate();
    const location = useLocation();
    const user = JSON.parse(localStorage.getItem("user") || "{}");

    const [counts, setCounts] = useState({
        orders: 0,
        returns: 0,
        activity: 0,
    });
    const [navOpen, setNavOpen] = useState(false);

    const seenKey = `pfu_seen_activity_${user?.id || user?.email || "admin"}`;

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
    };

    useEffect(() => {
        let isMounted = true;

        const fetchSidebarCounts = async () => {
            try {
                const ordersRes = await api.get("/orders", { params: { status: "pending" } });
                const pendingOrders = Array.isArray(ordersRes.data) ? ordersRes.data.length : 0;

                let openReturns = 0;
                try {
                    const returnsRes = await api.get("/returns", { params: { status: "requested" } });
                    openReturns = Array.isArray(returnsRes.data) ? returnsRes.data.length : 0;
                } catch {
                    openReturns = 0;
                }

                let activityCount = 0;
                if (user.role === "admin") {
                    try {
                        const activityRes = await api.get("/activity", { params: { page: 1, limit: 50 } });
                        const payload = activityRes.data;
                        const entries = Array.isArray(payload)
                            ? payload
                            : Array.isArray(payload?.data)
                              ? payload.data
                              : [];
                        const total = Array.isArray(payload)
                            ? payload.length
                            : Number(payload?.total ?? entries.length) || 0;

                        const latestId = entries.length > 0 ? Number(entries[0].id) || 0 : 0;

                        if (location.pathname === "/activity") {
                            localStorage.setItem(
                                seenKey,
                                JSON.stringify({ lastId: latestId, lastTotal: total })
                            );
                            activityCount = 0;
                        } else {
                            const seen = JSON.parse(localStorage.getItem(seenKey) || "null");
                            if (!seen) {
                                // First time tracking: show current count until visited once
                                activityCount = total;
                            } else if (seen.lastId > 0 && entries.length > 0) {
                                const unseenInBatch = entries.filter(
                                    (item) => (Number(item.id) || 0) > seen.lastId
                                ).length;
                                activityCount =
                                    entries.length < 50
                                        ? unseenInBatch
                                        : Math.max(unseenInBatch, total - (seen.lastTotal || 0));
                            } else {
                                activityCount = Math.max(0, total - (seen.lastTotal || 0));
                            }
                        }
                    } catch {
                        activityCount = 0;
                    }
                }

                if (isMounted) {
                    setCounts({
                        orders: pendingOrders,
                        returns: openReturns,
                        activity: activityCount,
                    });
                }
            } catch {
                // Silently ignore if endpoints fail so sidebar stays usable
            }
        };

        fetchSidebarCounts();
        return () => {
            isMounted = false;
        };
    }, [location.pathname, user.role, seenKey]);

    return (
        <div className="min-h-screen bg-gray-100 md:flex">
            {/* Phones get a top bar; the sidebar slides in as a drawer */}
            <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/8 bg-[#0F0F0F] px-4 py-2.5 md:hidden">
                <button
                    type="button"
                    onClick={() => setNavOpen(true)}
                    aria-label="Open menu"
                    aria-expanded={navOpen}
                    className="flex h-9 w-9 items-center justify-center rounded-md text-neutral-300 hover:bg-white/[0.08] hover:text-white"
                >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                        <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                </button>
                <img
                    src={`${import.meta.env.BASE_URL}images/pfunamedlogo.png`}
                    alt="PFU Inventory"
                    className="h-8 w-auto object-contain"
                />
            </header>

            {navOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/60 md:hidden"
                    onClick={() => setNavOpen(false)}
                    aria-hidden="true"
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex h-screen w-60 shrink-0 flex-col overflow-y-auto border-r border-white/8 bg-[#0F0F0F] px-3 py-4 text-neutral-300 backdrop-blur-md transition-transform duration-200 md:sticky md:top-0 md:z-auto md:translate-x-0 ${
                    navOpen ? "translate-x-0" : "-translate-x-full"
                }`}
            >
                {/* Brand Logo */}
                <div className="mb-6 flex items-center justify-center border-b border-white/8 pb-4">
                    <img
                        src={`${import.meta.env.BASE_URL}images/pfunamedlogo.png`}
                        alt="PFU Inventory"
                        className="h-16 w-auto max-w-180 object-contain"
                    />
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 space-y-5" onClick={() => setNavOpen(false)}>
                    <div className="space-y-0.5">
                        <NavLink to="/dashboard" className={linkClass}>
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                    )}
                                    <span className="flex items-center gap-2.5">
                                        <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                                        </svg>
                                        <span>Dashboard</span>
                                    </span>
                                </>
                            )}
                        </NavLink>

                        <NavLink to="/products" className={linkClass}>
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                    )}
                                    <span className="flex items-center gap-2.5">
                                        <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                        </svg>
                                        <span>Products</span>
                                    </span>
                                </>
                            )}
                        </NavLink>

                        <NavLink to="/orders" className={linkClass}>
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                    )}
                                    <span className="flex items-center gap-2.5">
                                        <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                                        </svg>
                                        <span>Orders</span>
                                    </span>
                                    {counts.orders > 0 && (
                                        <span className="rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-300">
                                            {counts.orders > 99 ? "99+" : counts.orders}
                                        </span>
                                    )}
                                </>
                            )}
                        </NavLink>

                        <NavLink to="/returns" className={linkClass}>
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                    )}
                                    <span className="flex items-center gap-2.5">
                                        <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z" />
                                        </svg>
                                        <span>Returns</span>
                                    </span>
                                    {counts.returns > 0 && (
                                        <span className="rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-300">
                                            {counts.returns > 99 ? "99+" : counts.returns}
                                        </span>
                                    )}
                                </>
                            )}
                        </NavLink>
                        <NavLink to="/reviews" className={linkClass}>
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                    )}
                                    <span className="flex items-center gap-2.5">
                                        <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.539-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                                        </svg>
                                        <span>Reviews</span>
                                    </span>
                                </>
                            )}
                        </NavLink>
                    </div>

                    {user.role === "admin" && (
                        <div className="space-y-0.5">
                            <p className="px-3 pb-1 text-[11px] font-medium text-neutral-500">
                                Management
                            </p>

                            <NavLink to="/staff" className={linkClass}>
                                {({ isActive }) => (
                                    <>
                                        {isActive && (
                                            <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                        )}
                                        <span className="flex items-center gap-2.5">
                                            <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                            </svg>
                                            <span>Staff</span>
                                        </span>
                                    </>
                                )}
                            </NavLink>

                            <NavLink to="/reports" className={linkClass}>
                                {({ isActive }) => (
                                    <>
                                        {isActive && (
                                            <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                        )}
                                        <span className="flex items-center gap-2.5">
                                            <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                            </svg>
                                            <span>Reports</span>
                                        </span>
                                    </>
                                )}
                            </NavLink>

                            <NavLink to="/activity" className={linkClass}>
                                {({ isActive }) => (
                                    <>
                                        {isActive && (
                                            <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                        )}
                                        <span className="flex items-center gap-2.5">
                                            <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            <span>Activity log</span>
                                        </span>
                                        {counts.activity > 0 && (
                                            <span className="rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-300">
                                                {counts.activity > 99 ? "99+" : counts.activity}
                                            </span>
                                        )}
                                    </>
                                )}
                            </NavLink>
                        </div>
                    )}

                    <div className="space-y-0.5">
                        <p className="px-3 pb-1 text-[11px] font-medium text-neutral-500">
                            System
                        </p>

                        <NavLink to="/settings" className={linkClass}>
                            {({ isActive }) => (
                                <>
                                    {isActive && (
                                        <span className="absolute inset-y-1 left-0 w-0.75 rounded-full bg-[#586FFB]" />
                                    )}
                                    <span className="flex items-center gap-2.5">
                                        <svg className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-neutral-200" fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                        <span>Settings</span>
                                    </span>
                                </>
                            )}
                        </NavLink>
                    </div>
                </nav>

                {/* User Footer & Logout */}
                <div className="mt-4 border-t border-white/8 pt-3 text-xs text-neutral-400">
                    <p className="font-medium text-neutral-200">
                        {user.first_name} {user.last_name}
                    </p>
                    <p className="mb-2.5 text-[11px] capitalize text-neutral-500">{user.role}</p>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center justify-center gap-2 rounded-md bg-white/4 px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                    >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            <main className="min-w-0 flex-1 bg-gray-100">
                <Outlet />
            </main>
        </div>
    );
}