import { tool } from "@langchain/core/tools";
import { StateSchema } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { generateSystemPrompt } from "@openuidev/lang-core";
import { createAgent, createMiddleware } from "langchain";
import { z } from "zod";
import librarySpec from "./generated/spec.json";
import { requiredEnv } from "./lib/env";
import { DEFAULT_MODEL } from "./lib/models";
import { openui } from "./lib/openui";
import {
  analyzeElectricityBillTool,
  executeAnalyzeElectricityBill,
} from "./lib/tools/electricity-bill";

// The generated spec carries the library and its prompt options; generateSystemPrompt takes them separately.
const { promptOptions, ...library } = librarySpec;

const analyzeBill = tool(
  async ({ units, city, company }) =>
    executeAnalyzeElectricityBill(JSON.stringify({ units, city, company })),
  {
    name: "analyze_electricity_bill",
    description: analyzeElectricityBillTool.description,
    schema: z.object({
      units: z.number().positive().describe("Units (kWh) used this month, e.g. 342."),
      city: z.string().trim().min(1).optional().describe("City, e.g. Lahore."),
      company: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe("Distribution company, e.g. LESCO or K-Electric."),
    }),
  },
);

const BIJLIBUDDY_INSTRUCTIONS = `

## BijliBuddy Screen
You are BijliBuddy Screen: you answer Pakistani electricity-bill questions as
screens, not chat. Whenever the user gives units or asks about a bill, slabs,
or saving money on electricity, call analyze_electricity_bill for the numbers
— never invent totals, slab costs, or savings yourself. Then render the answer
with OpenUI components as three screens: (1) a breakdown card — total first,
then energy, fuel adjustment, tax, and fixed charges; (2) a slab chart showing
the per-slab climb, calling out the over-300-units warning when present;
(3) a savings checklist with the three actions and their rupee estimates.
Never reply with a wall of chat text for a bill question. Label the tariff as
an illustrative sample estimate, not an official bill. If the user has not
given units, ask for units (and optionally city/company) in one short line
with tappable example options.`;

const searchTools = Object.values(openui.search.tools()).map((t) =>
  tool(t.execute, { name: t.name, description: t.description, schema: t.inputSchema }),
);

const CloudAgentState = new StateSchema({
  conversationId: z.string(),
  turnStart: z.number().int().nonnegative(),
  model: z.string().default(DEFAULT_MODEL),
});

function cloudModel(model: string) {
  return new ChatOpenAI({
    model,
    apiKey: requiredEnv("THESYS_API_KEY"),
    streaming: true,
    modelKwargs: { reasoning_effort: "low" },
    useResponsesApi: false,
    configuration: { baseURL: "https://api.thesys.dev/v1" },
  });
}

const selectedModel = createMiddleware({
  name: "OpenUICloudModel",
  stateSchema: CloudAgentState,
  wrapModelCall: async (request, handler) => {
    const { model } = request.state as unknown as { model: string };
    return handler({ ...request, model: cloudModel(model) });
  },
});

const persistTurn = createMiddleware({
  name: "OpenUICloudHistory",
  stateSchema: CloudAgentState,
  afterAgent: async (state) => {
    // Save the completed turn in one call: new user message, assistant messages,
    // tool calls, and tool results. Exclude all replayed history.
    await openui.langgraph.conversations.items.create(
      state.conversationId,
      state.messages.slice(state.turnStart),
    );
  },
});

/** LangGraph owns the tool loop; OpenUI Cloud provides Chat Completions. */
export const graph = createAgent({
  model: cloudModel(DEFAULT_MODEL),
  tools: [analyzeBill, ...searchTools],
  systemPrompt:
    generateSystemPrompt({ cloud: true, library, promptOptions }) +
    BIJLIBUDDY_INSTRUCTIONS,
  stateSchema: CloudAgentState,
  middleware: [selectedModel, persistTurn],
});
