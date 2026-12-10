import { useState } from 'react';
import { useNavigate, Link } from 'react-router';
import api from '../api/axios';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [keepSignedIn, setKeepSignedIn] = useState(
        () => localStorage.getItem('keepSignedIn') === 'true'
    );
    const [showResetInfo, setShowResetInfo] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const [legalModal, setLegalModal] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await api.post('/auth/login', { email, password });

            localStorage.setItem('token', res.data.token);
            localStorage.setItem('user', JSON.stringify(res.data.user));
            localStorage.setItem('keepSignedIn', String(keepSignedIn));

            navigate('/dashboard');
        } catch (err) {
            setError(err.response?.data?.message || 'Cannot reach the server');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="grid min-h-screen grid-cols-1 bg-gray-100 lg:h-screen lg:grid-cols-2 lg:overflow-hidden">
            {/* Left Side: Looping Video */}
            <div className="relative hidden h-full w-full overflow-hidden bg-black lg:block">
                <video
                    src={`${import.meta.env.BASE_URL}videos/pfuLoginTeaser.mp4`}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                />
            </div>

            {/* Right Side: Login Elements */}
            <div className="flex items-center justify-center p-6">
                <div className="relative w-full max-w-sm">
                    <img
                        src={`${import.meta.env.BASE_URL}images/pfunamedlogo.png`}
                        alt="PFU Named Logo"
                        className="absolute bottom-full left-1/2 mb-10 h-24 w-auto max-w-xs -translate-x-1/2 object-contain"
                    />

                    <form
                        onSubmit={handleSubmit}
                        className="w-full rounded-lg bg-white p-8 shadow"
                    >
                        <h1 className="text-2xl font-bold text-gray-900">Sign in</h1>
                        <p className="mb-6 text-sm font-light text-gray-500">
                            Please enter your details
                        </p>

                        {error && (
                            <p className="mb-4 rounded bg-red-100 p-2.5 text-sm text-red-700">
                                {error}
                            </p>
                        )}

                        {showResetInfo && (
                            <div className="mb-4 rounded border border-blue-200 bg-blue-50 p-2.5 text-xs text-[#586FFB]">
                                Contact your system administrator to reset your staff/admin password.
                            </div>
                        )}

                        {/* Email Field with Icon */}
                        <label
                            htmlFor="email"
                            className="mb-1 block text-sm font-medium text-gray-700"
                        >
                            Email
                        </label>
                        <div className="relative mb-4">
                            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                                <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                    />
                                </svg>
                            </span>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="juandelacruz@gmail.com"
                                required
                                className="w-full rounded border border-gray-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#586FFB]"
                            />
                        </div>

                        {/* Password Field with Icon & Show/Hide Toggle */}
                        <label
                            htmlFor="password"
                            className="mb-1 block text-sm font-medium text-gray-700"
                        >
                            Password
                        </label>
                        <div className="relative mb-4">
                            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                                <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                    />
                                </svg>
                            </span>
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                                className="w-full rounded border border-gray-300 py-2 pl-9 pr-10 text-sm outline-none focus:border-[#586FFB]"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 hover:text-gray-800"
                            >
                                {showPassword ? (
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                                        />
                                    </svg>
                                ) : (
                                    <svg
                                        className="h-4 w-4"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                        />
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                        />
                                    </svg>
                                )}
                            </button>
                        </div>

                        {/* Keep Me Signed In & Reset Password */}
                        <div className="mb-5 flex items-center justify-between text-xs">
                            <label className="flex cursor-pointer items-center gap-2 text-gray-700">
                                <input
                                    type="checkbox"
                                    checked={keepSignedIn}
                                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                                    className="h-4 w-4 rounded border-gray-300 text-[#586FFB] focus:ring-[#586FFB]"
                                />
                                <span>Keep me signed in</span>
                            </label>

                            <button
                                type="button"
                                onClick={() => setShowResetInfo((prev) => !prev)}
                                className="font-medium text-[#586FFB] hover:underline"
                            >
                                Reset password
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded bg-[#586FFB] p-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                            {loading ? 'Logging in...' : 'Log in'}
                        </button>
                    </form>

                    {/* Terms & Privacy Policy Below Form */}
                    <p className="mt-4 text-center text-xs text-gray-500">
                        By signing in, you agree to our{' '}
                        <button
                            type="button"
                            onClick={() => setLegalModal('terms')}
                            className="underline hover:text-gray-800"
                        >
                            Terms
                        </button>{' '}
                        and{' '}
                        <button
                            type="button"
                            onClick={() => setLegalModal('privacy')}
                            className="underline hover:text-gray-800"
                        >
                            Privacy Policy
                        </button>
                        .
                    </p>
                </div>
            </div>
            {legalModal && (
                <div
                    onClick={() => setLegalModal(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
                    >
                        <div className="mb-3 flex items-center justify-between border-b pb-2">
                            <h2 className="text-lg font-bold text-gray-900">
                                {legalModal === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setLegalModal(null)}
                                className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="max-h-64 space-y-3 overflow-y-auto text-sm leading-relaxed text-gray-600">
                            {legalModal === 'terms' ? (
                                <>
                                    <p>
                                        Access to PFU Inventory is restricted to authorized personnel only.
                                        You are responsible for safeguarding your account credentials.
                                    </p>
                                    <p>
                                        All inventory adjustments, order status changes, and stock records
                                        are logged for operational auditing.
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p>
                                        We collect only the account details (name, email, role, and login
                                        activity) required to authenticate users and maintain system security.
                                    </p>
                                    <p>
                                        Session tokens are stored locally in your browser and are never
                                        sold or shared with third parties.
                                    </p>
                                </>
                            )}
                        </div>

                        <div className="mt-5 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setLegalModal(null)}
                                className="rounded bg-[#586FFB] px-4 py-2 text-sm font-medium text-white hover:bg-[#172554]"
                            >
                                I Understand
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}