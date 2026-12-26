import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';

class SignInError extends CredentialsSignin {
    constructor(code) {
        super();
        this.code = code; // "access" | "locked" | "staff" | "install"
    }
}

/** Sign-in helpers return the user, or the name of what went wrong. */
const found = (result) => {
    if (typeof result === 'string') throw new SignInError(result);
    return result;
};
/** The database is not ready: said as such, not as a wrong password. */
const ready = async (way) => {
    try {
        return await way();
    } catch (error) {
        if (error?.notInstalled) throw new SignInError('install');
        throw error;
    }
};

// A waiter's phone stays connected; the manager's space asks who is there again every day.
const MANAGER_SESSION = 18 * 60 * 60 * 1000;

export const { handlers, auth, signIn, signOut } = NextAuth({
    trustHost: true,
    providers: [
        // The owner and the managers: e-mail and password
        Credentials({
            id: 'credentials',
            credentials: { email: { type: 'email' }, password: { type: 'password' } },
            async authorize({ email, password }) {
                const { withPassword } = await import('@/lib/sign-in');
                return ready(() => withPassword(email, password));
            },
        }),
        // Waiters: their name, then the six digits given by the manager
        Credentials({
            id: 'staff',
            credentials: { member: {}, pin: {} },
            async authorize({ member, pin }) {
                const { withPin } = await import('@/lib/sign-in');
                return found(await ready(() => withPin(member, pin)));
            },
        }),
        // Waiters and managers: the QR code or the barcode of their card
        Credentials({
            id: 'badge',
            credentials: { code: {}, space: {} },
            async authorize({ code, space }) {
                const { withBadge } = await import('@/lib/sign-in');
                return found(await ready(() => withBadge(code, space)));
            },
        }),
    ],
    pages: { signIn: '/admin/login' },
    session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 60 },
    callbacks: {
        jwt({ token, user }) {
            if (user) {
                token.role = user.role;
                token.sessionVersion = user.sessionVersion;
                token.badge = user.badge;
                token.until = user.role === 'staff' ? undefined : Date.now() + MANAGER_SESSION;
            }
            if (token.role !== 'staff' && !(token.until > Date.now())) return null;
            return token;
        },
        session({ session, token }) {
            session.user = { ...session.user, id: token.sub, role: token.role, sessionVersion: token.sessionVersion, badge: token.badge };
            return session;
        },
    },
    secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
});
