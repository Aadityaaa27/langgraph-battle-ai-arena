import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Router, type Request, type Response, type NextFunction } from "express";

interface StoredUser {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
}

export interface AuthUser {
    id: string;
    name: string;
    email: string;
}

const AUTH_SECRET = process.env.AUTH_SECRET || "langgraph-battle-arena-secret-key";
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = fs.existsSync(path.resolve(__dirname, "../../src"))
    ? path.resolve(__dirname, "../../data")
    : path.resolve(__dirname, "../../../data");
const usersFilePath = path.join(dataDir, "users.json");

function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(":");
    const salt = parts[0];
    const hashHex = parts[1];
    if (!salt || !hashHex) return false;

    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
}

function loadUsers(): Map<string, StoredUser> {
    const map = new Map<string, StoredUser>();

    // Always ensure a ready-to-use demo account exists
    const demoEmail = "demo@arena.ai";
    map.set(demoEmail, {
        id: "demo-user-1",
        name: "Demo User",
        email: demoEmail,
        passwordHash: hashPassword("demo1234"),
    });

    try {
        if (fs.existsSync(usersFilePath)) {
            const raw = fs.readFileSync(usersFilePath, "utf-8");
            const parsed = JSON.parse(raw) as StoredUser[];
            if (Array.isArray(parsed)) {
                for (const u of parsed) {
                    if (u && u.email && u.passwordHash) {
                        map.set(u.email.toLowerCase(), u);
                    }
                }
            }
        }
    } catch {
        // Fall back to in-memory map if disk read fails
    }

    return map;
}

const users = loadUsers();

function persistUsers(): void {
    try {
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        fs.writeFileSync(usersFilePath, JSON.stringify([...users.values()], null, 2), "utf-8");
    } catch {
        // Ignore persistence errors on read-only environments
    }
}

function createToken(user: AuthUser): string {
    const payload = {
        ...user,
        exp: Date.now() + TOKEN_TTL_MS,
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
    const sig = crypto
        .createHmac("sha256", AUTH_SECRET)
        .update(payloadB64)
        .digest("base64url");
    return `${payloadB64}.${sig}`;
}

export function verifyToken(token: string): AuthUser | null {
    const parts = token.split(".");
    const payloadB64 = parts[0];
    const sig = parts[1];
    if (!payloadB64 || !sig) return null;

    const expectedSig = crypto
        .createHmac("sha256", AUTH_SECRET)
        .update(payloadB64)
        .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }

    try {
        const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8")) as AuthUser & { exp?: number };
        if (!parsed.exp || Date.now() > parsed.exp) return null;
        return {
            id: parsed.id,
            name: parsed.name,
            email: parsed.email,
        };
    } catch {
        return null;
    }
}

function getTokenFromRequest(req: Request): string | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    return authHeader.slice(7).trim() || null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
    const token = getTokenFromRequest(req);
    if (!token) {
        res.status(401).json({ success: false, message: "Please login first." });
        return;
    }
    const user = verifyToken(token);
    if (!user) {
        res.status(401).json({ success: false, message: "Session expired. Please login again." });
        return;
    }
    (req as Request & { user?: AuthUser }).user = user;
    next();
}

export const authRouter = Router();

authRouter.post("/signup", (req: Request, res: Response) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!name || !email || password.length < 4) {
        res.status(400).json({
            success: false,
            message: "Name, valid email, and password (min 4 characters) are required.",
        });
        return;
    }

    if (users.has(email)) {
        res.status(409).json({
            success: false,
            message: "An account with this email already exists. Please login.",
        });
        return;
    }

    const newUser: StoredUser = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password),
    };

    users.set(email, newUser);
    persistUsers();

    const publicUser: AuthUser = { id: newUser.id, name: newUser.name, email: newUser.email };
    const token = createToken(publicUser);

    res.status(201).json({
        success: true,
        message: "Account created successfully",
        token,
        user: publicUser,
    });
});

authRouter.post("/login", (req: Request, res: Response) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
        res.status(400).json({
            success: false,
            message: "Email and password are required.",
        });
        return;
    }

    const existing = users.get(email);
    if (!existing || !verifyPassword(password, existing.passwordHash)) {
        res.status(401).json({
            success: false,
            message: "Invalid email or password.",
        });
        return;
    }

    const publicUser: AuthUser = { id: existing.id, name: existing.name, email: existing.email };
    const token = createToken(publicUser);

    res.status(200).json({
        success: true,
        message: "Logged in successfully",
        token,
        user: publicUser,
    });
});

authRouter.post("/logout", (_req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "Logged out successfully",
    });
});

authRouter.get("/me", requireAuth, (req: Request, res: Response) => {
    const user = (req as Request & { user?: AuthUser }).user;
    res.status(200).json({
        success: true,
        user,
    });
});
