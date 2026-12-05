import { useEffect, useState } from 'react';
import api from '../api/axios';

// Shows an image that is only available to logged-in staff (like a customer's return photo).
// A normal <img> cannot send the login token, so the picture is fetched with it and then displayed.
//   path  the API path, for example /returns/12/images/3/file
export default function AuthImage({ path, alt = '', className = '' }) {
    const [src, setSrc] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let objectUrl = null;
        let cancelled = false;

        api.get(path, { responseType: 'blob' })
            .then((res) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(res.data);
                setSrc(objectUrl);
            })
            .catch(() => {
                if (!cancelled) setFailed(true);
            });

        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [path]);

    if (failed) {
        return (
            <div className={`flex items-center justify-center bg-gray-100 text-xs text-gray-400 ${className}`}>
                Unavailable
            </div>
        );
    }
    if (!src) {
        return <div className={`animate-pulse bg-gray-100 ${className}`} />;
    }
    return <img src={src} alt={alt} className={className} />;
}
