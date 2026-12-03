// Every tool the agent has: the ones that read the graph, then the ones that act. The built-in planner,
// Claude on the site and the MCP server all take their tools from here.
import { ACTION_TOOLS } from "./actions";
import { READ_TOOLS, type ToolDef } from "./tools";

export const TOOLS: ToolDef[] = [...READ_TOOLS, ...ACTION_TOOLS];
export const TOOL = Object.fromEntries(TOOLS.map((t) => [t.name, t])) as Record<string, ToolDef>;
