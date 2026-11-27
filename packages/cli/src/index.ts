#!/usr/bin/env node
import { CliError } from "./errors";
import { runCli } from "./main";

try {
  await runCli(process.argv.slice(2));
} catch (error) {
  if (error instanceof CliError) {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
