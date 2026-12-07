import { ChatGoogle } from "@langchain/google";
import { ChatMistralAI } from "@langchain/mistralai";
import { ChatCohere } from "@langchain/cohere";
import config from "../config/config.js";



export const geminiModel = new ChatGoogle({
    model: "gemini-3.6-flash",
    apiKey: config.GOOGLE_API_KEY,
})

// Switched from ChatMistralAI ("mistral-medium-latest", which returned 402 billing_no_api_budget_configured)
export const mistralAIModel = new ChatGoogle({
    model: "gemini-3.5-flash",
    apiKey: config.GOOGLE_API_KEY,
})


export const cohereModel = new ChatCohere({
    model: "command-a-03-2025",
    apiKey: config.COHERE_API_KEY,
})
