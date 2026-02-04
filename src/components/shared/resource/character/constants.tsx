import { Star, Swords, Users, UserCircle2 } from "lucide-react";

export const ROLE_OPTIONS = [
    { value: "protagonist", label: "主角", icon: Star, desc: "主角", color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-200" },
    { value: "antagonist", label: "反派", icon: Swords, desc: "反派", color: "text-red-500", bg: "bg-red-500/10", border: "border-red-200" },
    { value: "supporting", label: "配角", icon: Users, desc: "配角", color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-200" },
    { value: "other", label: "其他", icon: UserCircle2, desc: "其他", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200" },
];

export const GENDER_OPTIONS = [
    { value: "male", label: "男" },
    { value: "female", label: "女" },
    { value: "other", label: "其他" }
];

export const AGE_RANGE_OPTIONS = [
    { value: "child", label: "儿童" },
    { value: "teen", label: "青少年" },
    { value: "adult", label: "成年" },
    { value: "elder", label: "中老年" }
];

export function getRoleLabel(role: string | null | undefined): string | undefined {
    if (!role) return undefined;
    const lower = role.toLowerCase();

    // Check main options
    const option = ROLE_OPTIONS.find(opt => opt.value === lower);
    if (option) return option.label;

    // Additional mappings
    if (lower === "deuteragonist") return "配角";

    return role; // Fallback to raw value
}

export function getRoleMeta(role: string | null | undefined) {
    const defaultMeta = { label: "其他", desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200", icon: UserCircle2 };

    if (!role) return defaultMeta;

    let normalizedRole = role.toLowerCase();
    if (normalizedRole === "deuteragonist") normalizedRole = "supporting";

    const option = ROLE_OPTIONS.find(opt => opt.value === normalizedRole);
    return option || { ...defaultMeta, label: role };
}

export function getGenderLabel(gender: string | null | undefined): string {
    if (!gender) return "-";
    const option = GENDER_OPTIONS.find(opt => opt.value === gender.toLowerCase());
    return option ? option.label : gender;
}

export function getAgeRangeLabel(ageRange: string | null | undefined): string {
    if (!ageRange) return "-";
    const option = AGE_RANGE_OPTIONS.find(opt => opt.value === ageRange.toLowerCase());
    return option ? option.label : ageRange;
}
