import "server-only";

import type { McpTool } from "../tool-types";
import { READ_TOOLS } from "./read";
import { TEMPLATE_TOOLS } from "./templates";
import { TIME_TOOLS } from "./time";
import { WRITE_TOOLS } from "./write";

export const MCP_TOOLS: McpTool[] = [...READ_TOOLS, ...TIME_TOOLS, ...TEMPLATE_TOOLS, ...WRITE_TOOLS];
