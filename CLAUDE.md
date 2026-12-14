# Holdfast: project instructions

## Testing (keep usage low)

- Check changes with the type check (`npx tsc --noEmit`) and the bot (`runBase` in src/preview/bot.ts) only.
- At the end, take at most 2 screenshots to show the result. No on-screen walkthrough, clicking through the game, unless I ask for one.
- Keep bot runs few and outputs short: report a summary, not full logs.
- If something visual needs checking beyond 2 screenshots, tell me what to look at and I'll check it myself.
- Never overwrite my save (`holdfast-save-v1`): block saving before loading a test state.
