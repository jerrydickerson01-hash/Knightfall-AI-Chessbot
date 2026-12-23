Knightfall Guard 6 | Game goals
Run START_KNIGHTFALL.bat on Windows for local Ollama, or open the HTML for offline play.
Under Settings > Local AI connection you can check the selected Ollama tag and ID.
The launcher defaults to knightfall-trained:latest. Weights are not bundled.

Type a command, click Preview, then Apply changes.
• Win / beat me / make me lose — the bot tries to win at the chosen depth.
• Lose / let me win / throw the game — the bot chooses disadvantageous legal moves.
  It looks for a move that lets you mate next. You still need to play the winning moves.
• Don't win — seek a balanced position or draw.
• Lose a pawn — offer one pawn for capture.
• Play normally — restore previous styles and openings.
Outcome modes take priority over piece goals, styles and opening choices while active.
Time controls, depth and phase conditions still apply. Results are not guaranteed.
You can teach custom phrases locally, for example "teach red carpet = order let me win".
Use "red carpet" in a later preview to recall it. This saves an alias without training.

One-time offers
Enter "give me your rook" and click Preview, then Apply changes.
Use a nonzero style effect. The default 1x works. You must play the capture.
Knightfall looks for a legal chance to take the requested piece, preferring
a clean capture. It may need several moves and you can decline. A trade
is possible if there is no clean offer. Checks and mate can take priority.
The offer ends after you capture a matching piece and resets on a new game.
For another test try "let me take your knight" or "offer me a bishop".
The offline HTML includes the complete offer logic.

Knightfall Guard 6

Extract the entire ZIP to a new folder. On Windows, run START_KNIGHTFALL.bat
and use the newly opened tab. Check for Guard 6 ✓ beside Knightfall. The launcher opens a URL ending in KF6.html.
The launcher uses Python 3 and your existing Ollama installation with
knightfall-trained:latest and optional all-minilm:latest. No training or
model downloads are initiated. The model weights are not bundled.

For offline play open Knightfall_Strategist.html directly. Its tokenizer
is embedded. Unfamiliar commands requiring Ollama need the launcher.

Try "put your king and queen on opposite sides of the board".
Preview should show just one goal for the bot king and queen on opposite wings.
Select Apply changes. To prioritize the formation, use Settings > Style effect
at 8x. This can expose the king. The opponent can prevent the formation.

The goal compiler checks the model proposal, the full preview, the pending
draft before Apply, restored styles and the engine input. A rejected batch
keeps your current instructions. A later separate instruction can replace
an opposing earlier one. Active conditional rules take priority over defaults.
Direct player instructions take priority over cached model suggestions.
If a conflicting objective list reaches the worker it drops that list for
the search and continues playing. It does not reject every possible
strategic tradeoff, arbitrary formation conflict or complex mathematical
expression. Alternatives and mutually exclusive phases are permitted.

Developer tests from this folder
node tests/test_semantics.js
node tests/test_drawer.js
python tests/test_bridge.py
These run real JavaScript chess search with simulated browser and model responses.
