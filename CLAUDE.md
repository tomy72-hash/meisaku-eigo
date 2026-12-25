# 名作で英語 (meisaku-eigo)

An offline PWA for studying English with Japanese classics at three levels
(easy / mid / adv). GitHub Pages serves the `main` branch.
Reply to the user in Japanese.

## When the user pastes a 問題作成 line

Example: `名作で英語 問題作成: akahige-1-1/mid/38, kumo-no-ito/easy/12`

Treat the line as a request to write and publish review quizzes for those
sentences. The user marked them as hard to understand.

1. Run `python3 -X utf8 tools/quiz_src.py "<pasted line>"`. It prints each
   sentence with its context. Skip any marked `[quiz exists]` and say so.
2. Read the surrounding paragraphs in `works/<id>/data.json` (`ja`, `adv`)
   to be sure who does what and what happens next.
3. Add the quizzes to `works/<id>/quiz.json`. Keep the existing entries.
4. Check the file (see below), then commit and publish.

### Writing the questions

- 2-3 questions per sentence, each from a different angle:
  - `structure`: who did what, what a word refers to, how parts connect
  - `nuance`: what a word or phrase means or suggests here
  - `intent`: why the writer or character says it, how someone feels
- Ask about what makes this sentence hard, not about trivia.
- Easy English only, at every level. No Japanese translation.
- Four choices, one clearly right. Wrong choices should be believable
  mistakes, and the right one should not stand out by its length.
- Vary the position of the right answer.
- Give a reason for every choice, starting with "Yes." or "No.".
- Every reason must agree with the story.

### Format of quiz.json

```json
{
 "mid/38": {
  "qs": [
   {
    "k": "structure",
    "q": "Question text",
    "c": ["choice 0", "choice 1", "choice 2", "choice 3"],
    "a": 2,
    "why": ["No. ...", "No. ...", "Yes. ...", "No. ..."]
   }
  ]
 }
}
```

The key is `<level>/<sentence index>`, copied from the pasted line.
`a` is the index of the right choice, starting from 0.

### Checking and publishing

- Valid JSON; `c` and `why` have the same length; `why[a]` starts with
  "Yes." and all the others with "No.".
- Commit only the `quiz.json` files. Do not touch audio, `data.json`,
  `index.html` or `sw.js`. No VERSION bump is needed.
- Push to `main`. If this session cannot push to `main`, open a pull
  request and tell the user that the quizzes go live after they merge it.
- In the reply, list the sentences and what each question asks about,
  but do not reveal the answers.
