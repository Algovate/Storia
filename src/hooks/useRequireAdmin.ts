/**
 * Custom hook for admin role verification in client components
 * 
 * Automatically redirects non-admin users to home page
 * Returns loading state for conditional rendering
 */
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

interface UseRequireAdminReturn {
    isLoading: boolean;
    isAdmin: boolean;
}

/**
 * Require admin role for client components
 * 
 * @returns Object with isLoading and isAdmin flags
 * 
 * @example
 * ```tsx
 * export default function AdminPage() {
 *   const { isLoading } = useRequireAdmin();
 *   
 *   if (isLoading) return <LoadingSpinner />;
 *   
 *   return <div>Admin content</div>;
 * }
 * ```
 */
export function useRequireAdmin(): UseRequireAdminReturn {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [isVerified, setIsVerified] = useState(false);

    useEffect(() => {
        if (status === "loading") return;

        if (!session?.user || session.user.role !== "admin") {
            router.push("/");
            return;
        }

        setIsVerified(true);
    }, [session, status, router]);

    return {
        isLoading: status === "loading" || !isVerified,
        isAdmin: isVerified,
    };
}
