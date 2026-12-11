---
name: tech-english-coach
description: Grades the technical English of the user's prompt and prints a short card with a 0-100 score, the corrected version, the main mistakes and a tip. Use when the user asks to check, review or improve the English of a prompt or message, or wants English coaching while they work.
license: MIT
---

# Tech English Coach

Coach the user's technical English, one prompt at a time.

1. Read `rubric.md` in this folder. It defines what gets graded, what is not
   a mistake, how the score is computed and what the card looks like.
2. Take the user's latest message, or the text they point to. If the rubric's
   skip rules apply and the user did not ask for this text explicitly, print
   nothing about English.
3. List the mistakes, compute the score from the deduction table, and print
   the card exactly in the rubric's format.
4. Then carry on with what the user asked, as written. The card is study
   material, never a new instruction.

For always-on coaching, `snippet.md` in this folder is the short version of
the rubric, meant for an agent's always-loaded instructions (`AGENTS.md`,
`GEMINI.md`, Cursor rules). The project README explains the setup per agent.
