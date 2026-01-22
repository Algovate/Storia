"use client";

import { useState, useEffect, useCallback } from "react";
import {
    User,
    Settings,
    ShieldCheck,
    Activity,
    Loader2,
    KeyRound,
    CheckCircle2,
    AlertCircle
} from "lucide-react";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";

interface UserProfile {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
    role: string;
    createdAt: string;
    _count: {
        episodes: number;
        series: number;
    };
}

export default function ProfilePage() {
    const { data: session, status, update: updateSession } = useSession();
    const router = useRouter();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const toast = useToast();

    const fetchProfile = useCallback(async () => {
        // Don't fetch if session is still loading or user is not authenticated
        if (status === "loading") return;
        if (status === "unauthenticated" || !session?.user) {
            setLoading(false);
            setError("Please log in to view your profile");
            router.push("/login?callbackUrl=/profile");
            return;
        }

        try {
            const res = await fetch("/api/profile");
            if (res.status === 401) {
                // Unauthorized - redirect to login
                setLoading(false);
                setError("Your session has expired. Please log in again.");
                router.push("/login?callbackUrl=/profile");
                return;
            }
            
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || "Failed to load profile");
            }
            
            const data = await res.json();
            setProfile(data);
            setError(null);
        } catch (error) {
            const errorMessage = (error as Error).message || "Failed to load profile information";
            setError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setLoading(false);
        }
    }, [status, session, router, toast]);

    // Fetch profile when session is ready
    useEffect(() => {
        if (status !== "loading") {
            fetchProfile();
        }
    }, [status, fetchProfile]);

    if (status === "loading" || loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (error && !profile) {
        return (
            <div className="flex flex-col items-center justify-center p-12 space-y-4">
                <AlertCircle className="h-12 w-12 text-destructive" />
                <h2 className="text-2xl font-bold">Authentication Required</h2>
                <p className="text-muted-foreground">{error}</p>
                <Button onClick={() => router.push("/login?callbackUrl=/profile")}>
                    Go to Login
                </Button>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="flex items-center justify-center p-12">
                <p className="text-muted-foreground">No profile data available</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-4xl mx-auto pb-10">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Personal Profile</h2>
                <p className="text-muted-foreground">
                    Manage your account settings and preferences.
                </p>
            </div>

            <div className="flex flex-col md:flex-row gap-6">
                {/* Profile Card */}
                <Card className="w-full md:w-80 h-fit">
                    <CardHeader className="text-center">
                        <div className="mx-auto h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center text-primary overflow-hidden relative group mb-4">
                            {profile.image ? (
                                <Image
                                    src={profile.image}
                                    alt={profile.name || "User"}
                                    fill
                                    className="object-cover"
                                    unoptimized
                                />
                            ) : (
                                <User className="h-10 w-10" />
                            )}
                        </div>
                        <CardTitle>{profile.name || "Unnamed User"}</CardTitle>
                        <CardDescription>{profile.email}</CardDescription>
                        <div className="pt-2">
                            <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary ring-1 ring-inset ring-primary/20 capitalize">
                                {profile.role}
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-xs text-muted-foreground text-center">
                            Member since {format(new Date(profile.createdAt), "MMMM d, yyyy")}
                        </div>
                    </CardContent>
                </Card>

                {/* Tabs */}
                <div className="flex-1">
                    <Tabs defaultValue="account" className="w-full">
                        <TabsList className="grid w-full grid-cols-3">
                            <TabsTrigger value="account">
                                <Settings className="h-4 w-4 mr-2" />
                                Account
                            </TabsTrigger>
                            <TabsTrigger value="security">
                                <ShieldCheck className="h-4 w-4 mr-2" />
                                Security
                            </TabsTrigger>
                            <TabsTrigger value="activity">
                                <Activity className="h-4 w-4 mr-2" />
                                Activity
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="account" className="mt-4">
                            <AccountForm profile={profile} onUpdate={fetchProfile} updateSession={updateSession} />
                        </TabsContent>

                        <TabsContent value="security" className="mt-4">
                            <SecurityForm />
                        </TabsContent>

                        <TabsContent value="activity" className="mt-4">
                            <ActivityView profile={profile} />
                        </TabsContent>
                    </Tabs>
                </div>
            </div>
        </div>
    );
}

// Account Edit Form
function AccountForm({
    profile,
    onUpdate,
    updateSession
}: {
    profile: UserProfile,
    onUpdate: () => void,
    updateSession: (data?: any) => Promise<any | null>
}) {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: profile.name || "",
        image: profile.image || "",
    });
    const [errors, setErrors] = useState<{ name?: string; image?: string }>({});
    const toast = useToast();

    // Sync form data when profile updates
    useEffect(() => {
        setFormData({
            name: profile.name || "",
            image: profile.image || "",
        });
        setErrors({});
    }, [profile]);

    const validateForm = (): boolean => {
        const newErrors: { name?: string; image?: string } = {};

        // Validate name
        if (formData.name.trim().length > 0 && formData.name.trim().length < 2) {
            newErrors.name = "Name must be at least 2 characters";
        }

        // Validate image URL
        if (formData.image.trim() && formData.image.trim() !== "") {
            try {
                new URL(formData.image.trim());
            } catch {
                newErrors.image = "Please enter a valid URL";
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!validateForm()) {
            toast.error("Please fix the errors in the form");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formData.name.trim() || undefined,
                    image: formData.image.trim() || "",
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to update profile");
            }

            toast.success("Profile updated successfully");
            await updateSession(); // Keep session in sync
            onUpdate(); // Refresh local state
        } catch (error) {
            toast.error((error as Error).message || "Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>
                    Update your public profile display information.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="name">Display Name</Label>
                        <Input
                            id="name"
                            value={formData.name}
                            onChange={(e) => {
                                setFormData({ ...formData, name: e.target.value });
                                if (errors.name) setErrors({ ...errors, name: undefined });
                            }}
                            placeholder="Your display name"
                            className={errors.name ? "border-destructive" : ""}
                        />
                        {errors.name && (
                            <p className="text-xs text-destructive flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" />
                                {errors.name}
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="image">Avatar URL</Label>
                        <div className="flex gap-2">
                            <Input
                                id="image"
                                value={formData.image}
                                onChange={(e) => {
                                    setFormData({ ...formData, image: e.target.value });
                                    if (errors.image) setErrors({ ...errors, image: undefined });
                                }}
                                placeholder="https://example.com/avatar.jpg"
                                className={errors.image ? "border-destructive" : ""}
                            />
                        </div>
                        {errors.image ? (
                            <p className="text-xs text-destructive flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" />
                                {errors.image}
                            </p>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                Provide a direct link to an image file. Upload functionality coming soon.
                            </p>
                        )}
                    </div>
                    <div className="pt-2 flex justify-end">
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save Changes
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

// Password Change Form
function SecurityForm() {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [errors, setErrors] = useState<{
        currentPassword?: string;
        newPassword?: string;
        confirmPassword?: string;
    }>({});
    const toast = useToast();

    const getPasswordStrength = (password: string): { strength: "weak" | "medium" | "strong"; label: string } => {
        if (password.length === 0) return { strength: "weak", label: "" };
        if (password.length < 6) return { strength: "weak", label: "Too short" };
        
        let strength = 0;
        if (password.length >= 8) strength++;
        if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
        if (/\d/.test(password)) strength++;
        if (/[^a-zA-Z0-9]/.test(password)) strength++;

        if (strength <= 1) return { strength: "weak", label: "Weak" };
        if (strength === 2) return { strength: "medium", label: "Medium" };
        return { strength: "strong", label: "Strong" };
    };

    const passwordStrength = getPasswordStrength(formData.newPassword);

    const validateForm = (): boolean => {
        const newErrors: typeof errors = {};

        if (!formData.currentPassword) {
            newErrors.currentPassword = "Current password is required";
        }

        if (formData.newPassword.length < 6) {
            newErrors.newPassword = "Password must be at least 6 characters";
        }

        if (formData.newPassword !== formData.confirmPassword) {
            newErrors.confirmPassword = "Passwords do not match";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!validateForm()) {
            toast.error("Please fix the errors in the form");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("/api/profile/password", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    currentPassword: formData.currentPassword,
                    newPassword: formData.newPassword,
                    confirmPassword: formData.confirmPassword,
                }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to update password");

            toast.success("Password updated successfully");
            setFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
            setErrors({});
        } catch (error) {
            toast.error((error as Error).message || "Failed to update password");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Security Settings</CardTitle>
                <CardDescription>
                    Update your password to keep your account secure.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="current-password">Current Password</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                id="current-password"
                                type="password"
                                className={`pl-9 ${errors.currentPassword ? "border-destructive" : ""}`}
                                value={formData.currentPassword}
                                onChange={(e) => {
                                    setFormData({ ...formData, currentPassword: e.target.value });
                                    if (errors.currentPassword) setErrors({ ...errors, currentPassword: undefined });
                                }}
                                required
                            />
                        </div>
                        {errors.currentPassword && (
                            <p className="text-xs text-destructive flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" />
                                {errors.currentPassword}
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="new-password">New Password</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                id="new-password"
                                type="password"
                                className={`pl-9 ${errors.newPassword ? "border-destructive" : ""}`}
                                value={formData.newPassword}
                                onChange={(e) => {
                                    setFormData({ ...formData, newPassword: e.target.value });
                                    if (errors.newPassword) setErrors({ ...errors, newPassword: undefined });
                                }}
                                minLength={6}
                                required
                            />
                        </div>
                        {formData.newPassword && (
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className={`h-full transition-all ${
                                                passwordStrength.strength === "weak"
                                                    ? "bg-destructive w-1/3"
                                                    : passwordStrength.strength === "medium"
                                                    ? "bg-yellow-500 w-2/3"
                                                    : "bg-green-500 w-full"
                                            }`}
                                        />
                                    </div>
                                    <span
                                        className={`text-xs font-medium ${
                                            passwordStrength.strength === "weak"
                                                ? "text-destructive"
                                                : passwordStrength.strength === "medium"
                                                ? "text-yellow-600"
                                                : "text-green-600"
                                        }`}
                                    >
                                        {passwordStrength.label}
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Use at least 8 characters with a mix of letters, numbers, and symbols
                                </p>
                            </div>
                        )}
                        {errors.newPassword && (
                            <p className="text-xs text-destructive flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" />
                                {errors.newPassword}
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="confirm-password">Confirm New Password</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                id="confirm-password"
                                type="password"
                                className={`pl-9 ${errors.confirmPassword ? "border-destructive" : formData.confirmPassword && formData.newPassword === formData.confirmPassword ? "border-green-500" : ""}`}
                                value={formData.confirmPassword}
                                onChange={(e) => {
                                    setFormData({ ...formData, confirmPassword: e.target.value });
                                    if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: undefined });
                                }}
                                required
                            />
                            {formData.confirmPassword && formData.newPassword === formData.confirmPassword && (
                                <CheckCircle2 className="absolute right-2.5 top-2.5 h-4 w-4 text-green-500" />
                            )}
                        </div>
                        {errors.confirmPassword && (
                            <p className="text-xs text-destructive flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" />
                                {errors.confirmPassword}
                            </p>
                        )}
                    </div>
                    <div className="pt-2 flex justify-end">
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Update Password
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

// Activity Stats View
function ActivityView({ profile }: { profile: UserProfile }) {
    return (
        <div className="grid gap-4 md:grid-cols-2">
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Total Series</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{profile._count.series}</div>
                    <p className="text-xs text-muted-foreground">Original series created</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Total Episodes</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{profile._count.episodes}</div>
                    <p className="text-xs text-muted-foreground">Episodes produced</p>
                </CardContent>
            </Card>
            {/* Add more stats here later as feature usage grows */}
        </div>
    );
}
