/** Landing-page FAQ. Rendered as HTML and as FAQPage structured data. */
export const FAQ: { question: string; answer: string }[] = [
  {
    question: 'What is FSRS?',
    answer:
      'FSRS (Free Spaced Repetition Scheduler) is an open-source spaced repetition algorithm. It models each memory with three numbers, difficulty, stability and retrievability, and uses them to predict the probability that you can still recall a card. Reviews are scheduled for when that probability falls to your chosen target.',
  },
  {
    question: 'How is FSRS different from older algorithms like SM-2?',
    answer:
      'SM-2 multiplies each interval by a fixed “ease” factor and never estimates how likely you are to remember. FSRS predicts recall probability directly, is trained on large collections of real review data, and can be fitted to your own history. In open benchmarks on real review data it predicts forgetting more accurately, so reviews land closer to the moment you would actually forget.',
  },
  {
    question: 'Do I need an account?',
    answer:
      'No. Ebbflow stores everything locally in your browser and works without signing in. Optional sync between devices is planned for later, and it will be opt-in.',
  },
  {
    question: 'Is my data private?',
    answer:
      'Yes. Your cards and review history stay on your device by default. Even personalising the FSRS parameters runs locally in your browser.',
  },
  {
    question: 'Can I import my existing flashcards?',
    answer:
      'Import from CSV files and from .apkg deck packages is planned, including review history, so FSRS can start from what you have already learned.',
  },
  {
    question: 'Is Ebbflow ready to use?',
    answer:
      'Not yet. Ebbflow is in early development and is being built in the open, starting with decks, cards and FSRS review sessions. This page describes what it is designed to do.',
  },
]
