import type { Request, Response, NextFunction } from "express";
import { verifyAuth0Token, verifyAuth0TokenBasic } from "../utils/auth0";
import type { AuthUser } from "../types/index.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const verifyTokenMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    res.status(401).json({ error: "No token provided" });
    return;
  }

  try {
    const useFullVerification =
      process.env.AUTH0_DOMAIN && process.env.AUTH0_AUDIENCE;

    let user: AuthUser;

    if (useFullVerification) {
      console.log("Using full Auth0 signature verification");
      user = await verifyAuth0Token(token);
    } else {
      console.log("Using basic token verification (development mode)");
      user = verifyAuth0TokenBasic(token);
    }

    req.user = user;
    next();
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Token verification failed";
    console.error("Token verification error:", errorMessage);
    res.status(401).json({ error: errorMessage });
  }
};
