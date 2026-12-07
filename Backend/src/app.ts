import express from 'express';
import runGraph from "./ai/graph.ai.js"
import cors from "cors"
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { authRouter, requireAuth } from "./auth/auth.js";

const app = express();
app.use(express.json())
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
}))

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicPath = fs.existsSync(path.resolve(__dirname, "../public"))
    ? path.resolve(__dirname, "../public")
    : path.resolve(__dirname, "../../public");

app.use(express.static(publicPath));
app.use("/api/auth", authRouter);


app.get('/api/test', async (req, res) => {

    const result = await runGraph("Write an code for Factorial function in js")

    res.json(result)
})

app.post("/invoke", requireAuth, async (req, res) => {

    const { input } = req.body
    if (!input || typeof input !== "string" || !input.trim()) {
        res.status(400).json({
            message: "Please provide a valid problem input.",
            success: false,
        });
        return;
    }

    try {
        const result = await runGraph(input)

        res.status(200).json({
            message: "Graph executed successfully",
            success: true,
            result
        })
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to run AI arena";
        res.status(500).json({
            message,
            success: false,
        });
    }

})

app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(publicPath, "index.html"));
})



export default app;