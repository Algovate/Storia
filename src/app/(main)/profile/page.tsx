"use client";

import { useState, useEffect, useCallback } from "react";
import {
    User,
    Settings,
    ShieldCheck,
    Activity,
    Loader2,
    Save,
    KeyRound,
    Camera
} from "lucide-react";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { format } from "date-fns";

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/Card";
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
    const { data: session, update: updateSession } = useSession();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const toast = useToast();

    const fetchProfile = useCallback(async () => {
        try {
            const res = await fetch("/api/profile");
            if (!res.ok) throw new Error("Failed to load profile");
            const data = await res.json();
            setProfile(data);
        } catch {
            toast.error("Failed to load profile information");
        } finally {
            setLoading(false);
        }
    }, [toast]);

    // Fetch profile on mount
    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    if (loading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (!profile) return null;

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
    const toast = useToast();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            if (!res.ok) throw new Error("Failed to update profile");

            toast.success("Profile updated successfully");
            await updateSession(); // Keep session in sync
            onUpdate(); // Refresh local state
        } catch (error) {
            toast.error("Failed to update profile");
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
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Your display name"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="image">Avatar URL</Label>
                        <div className="flex gap-2">
                            <Input
                                id="image"
                                value={formData.image}
                                onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                                placeholder="https://example.com/avatar.jpg"
                            />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Provide a direct link to an image file. Upload functionality coming soon.
                        </p>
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
    const toast = useToast();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (formData.newPassword !== formData.confirmPassword) {
            toast.error("New passwords do not match");
            return;
        }
        setLoading(true);
        try {
            const res = await fetch("/api/profile/password", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to update password");

            toast.success("Password updated successfully");
            setFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
        } catch (error) {
            toast.error((error as Error).message);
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
                                className="pl-9"
                                value={formData.currentPassword}
                                onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                                required
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="new-password">New Password</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                id="new-password"
                                type="password"
                                className="pl-9"
                                value={formData.newPassword}
                                onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                                minLength={6}
                                required
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="confirm-password">Confirm New Password</Label>
                        <div className="relative">
                            <KeyRound className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                id="confirm-password"
                                type="password"
                                className="pl-9"
                                value={formData.confirmPassword}
                                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                                required
                            />
                        </div>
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
