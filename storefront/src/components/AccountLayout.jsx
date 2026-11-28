import { NavLink, Outlet } from 'react-router';

export default function AccountLayout() {
  const tab = ({ isActive }) =>
    `-mb-px border-b-2 px-4 py-2 ${
      isActive ? 'border-neutral-900 font-medium' : 'border-transparent text-neutral-500 hover:text-neutral-900'
    }`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">My account</h1>
      <nav className="mb-6 flex border-b">
        <NavLink to="/account" end className={tab}>
          Profile
        </NavLink>
        <NavLink to="/account/orders" className={tab}>
          Orders
        </NavLink>
        <NavLink to="/account/addresses" className={tab}>
          Addresses
        </NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
