// Emits answers.json ({ "YYYY-MM-DD": "answer text" }) into the build so
// the NoodleGames hub can show yesterday's answers. Same file in every game
// that has a text answer; only the answerOf function in vite.config differs.
export default function answersPlugin(puzzles, answerOf) {
  return {
    name: 'noodle-answers',
    apply: 'build',
    generateBundle() {
      const out = {};
      for (const [date, puzzle] of Object.entries(puzzles)) {
        const text = answerOf(puzzle);
        if (text) out[date] = text;
      }
      this.emitFile({ type: 'asset', fileName: 'answers.json', source: JSON.stringify(out) });
    },
  };
}
