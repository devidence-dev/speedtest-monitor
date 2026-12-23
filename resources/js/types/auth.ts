export type UserRole = 'admin' | 'user';

export interface AuthUser {
    username: string;
    role: UserRole;
}

export interface SharedAuthProps {
    auth?: {
        user: AuthUser | null;
    };
    status?: string | null;
    [key: string]: unknown;
}
