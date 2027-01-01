import "server-only";

import type { McpTool } from "../tool-types";
import { READ_TOOLS } from "./read";
import { WRITE_TOOLS } from "./write";

export const MCP_TOOLS: McpTool[] = [...READ_TOOLS, ...WRITE_TOOLS];
