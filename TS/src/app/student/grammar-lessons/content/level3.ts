import type { GrammarModule } from '../grammarContent'

/**
 * Level 3 · Advanced — the six modules at professional depth.
 * Text markup: *word* is highlighted in the lesson.
 */
export const LEVEL3_MODULES: GrammarModule[] = [
  // ───────────────────────── 1. Parts of Speech ─────────────────────────
  {
    key: 'parts-of-speech',
    lessons: [
      {
        id: 'l3-gerunds-infinitives',
        title: 'Gerunds & Infinitives',
        summary: 'Verb + -ing or verb + to + base verb?',
        minutes: 6,
        intro: 'A *gerund* (-ing form) and an *infinitive* (to + verb) can both act as nouns. Some verbs take only one, and a few change meaning.',
        rules: [
          { title: 'Verb + gerund', text: 'enjoy, avoid, finish, suggest, consider, mind, keep.', examples: ['I *enjoy working* in teams.', 'She *suggested meeting* on Monday.'] },
          { title: 'Verb + infinitive', text: 'want, decide, plan, hope, agree, refuse, expect.', examples: ['We *decided to launch* next month.', 'He *refused to sign*.'] },
          { title: 'Meaning changes', text: 'stop / remember / forget / try.', examples: ['He *stopped smoking*. (quit)', 'He *stopped to smoke*. (paused in order to smoke)', '*Remember to lock* the door.'] },
          { title: 'After prepositions', text: 'Always use a gerund.', examples: ['I look forward *to hearing* from you.', 'She is good at *managing* people.'] },
        ],
        mistakes: [
          { wrong: 'I look forward to hear from you.', right: 'I look forward to hearing from you.', why: 'Here "to" is a preposition, so a gerund follows.' },
          { wrong: 'He suggested to meet tomorrow.', right: 'He suggested meeting tomorrow.', why: '"Suggest" takes a gerund.' },
        ],
      },
      {
        id: 'l3-participle-adjectives',
        title: 'Participle Adjectives (-ed / -ing)',
        summary: 'bored vs boring, interested vs interesting.',
        minutes: 4,
        intro: '*-ed adjectives* describe how a person feels. *-ing adjectives* describe the thing that causes the feeling.',
        rules: [
          { title: '-ed = feeling', text: '', examples: ['I was *bored* in the lecture.', 'She is *interested* in AI.'] },
          { title: '-ing = cause', text: '', examples: ['The lecture was *boring*.', 'AI is an *interesting* field.'] },
        ],
        mistakes: [
          { wrong: 'I am very exciting about the job.', right: 'I am very excited about the job.', why: 'You feel excited; the job is exciting.' },
        ],
      },
      {
        id: 'l3-relative-pronouns',
        title: 'Relative Pronouns',
        summary: 'who, whom, whose, which and that.',
        minutes: 6,
        intro: '*Relative pronouns* begin a clause that gives more information about a noun.',
        rules: [
          { title: 'who / whom', text: 'People. whom is the formal object form.', examples: ['The candidate *who* applied first…', 'The officer *to whom* I spoke…'] },
          { title: 'which / that', text: 'Things. "that" only in defining clauses (no commas).', examples: ['The report *that* you sent is clear.', 'Our office, *which* is in Hitech City, opens at 9.'] },
          { title: 'whose', text: 'Possession — people or things.', examples: ['The student *whose* project won…'] },
        ],
      },
    ],
    exam: [
      { q: 'I am looking forward to ___ you.', options: ['meet', 'meeting', 'met', 'be meet'], answer: 1, explain: 'After the preposition "to", use a gerund.' },
      { q: 'They decided ___ the event.', options: ['postponing', 'to postpone', 'postpone', 'postponed'], answer: 1, explain: '"Decide" + infinitive.' },
      { q: 'Would you mind ___ the window?', options: ['to open', 'opening', 'open', 'opened'], answer: 1, explain: '"Mind" + gerund.' },
      { q: 'He stopped ___ when the teacher entered. (He became silent.)', options: ['talking', 'to talk', 'talk', 'talked'], answer: 0, explain: '"Stop + -ing" = quit doing the action.' },
      { q: 'The movie was so ___ that I slept.', options: ['bored', 'boring', 'bore', 'boredom'], answer: 1, explain: 'The movie causes the feeling → "boring".' },
      { q: 'The engineer ___ designed the bridge got an award.', options: ['which', 'who', 'whom', 'whose'], answer: 1, explain: 'A person as subject → "who".' },
      { q: 'This is the employee ___ laptop was stolen.', options: ['who', 'whom', 'whose', 'which'], answer: 2, explain: 'Possession → "whose".' },
    ],
  },

  // ───────────────────────── 2. Articles ─────────────────────────
  {
    key: 'articles',
    lessons: [
      {
        id: 'l3-generic-articles',
        title: 'Generic Reference & Abstract Nouns',
        summary: 'Talking about a whole class of things.',
        minutes: 5,
        intro: 'There are three ways to talk about something *in general*: plural without an article, a / an + singular, or the + singular (formal).',
        rules: [
          { title: 'Three generic forms', text: 'All mean "computers in general".', examples: ['*Computers* have changed our lives.', '*A computer* needs regular updates.', '*The computer* has changed our lives. (formal)'] },
          { title: 'Abstract nouns', text: 'General → no article; specific → the.', examples: ['*Success* needs patience.', '*The success* of this project surprised us.'] },
        ],
      },
      {
        id: 'l3-article-errors',
        title: 'Article Errors in Professional Writing',
        summary: 'Common slips in emails, résumés and reports.',
        minutes: 5,
        intro: 'Article mistakes are among the most common errors in workplace English. These patterns fix most of them.',
        rules: [
          { title: 'Abbreviations follow sound', text: '', examples: ['*an* HR manager', '*a* UX designer', '*an* SQL query (if read "es-cue-el")'] },
          { title: 'Fixed professional phrases', text: '', examples: ['in *the* morning, at *the* end of *the* day', 'on *a* daily basis', 'as *a* result'] },
          { title: 'Résumé style', text: 'Bullet points usually drop articles at the start.', examples: ['Led *a* team of five → "Led team of five" is acceptable in bullets.'] },
        ],
        mistakes: [
          { wrong: 'I have a 2 years of experience.', right: 'I have 2 years of experience.', why: 'Plural "years" takes no "a".' },
          { wrong: 'She is a MBA graduate.', right: 'She is an MBA graduate.', why: '"MBA" starts with the vowel sound "em".' },
        ],
      },
    ],
    exam: [
      { q: '___ are essential for modern offices.', options: ['A computers', 'Computers', 'The computer are', 'An computers'], answer: 1, explain: 'Plural without article for general meaning.' },
      { q: '___ success of the launch was celebrated.', options: ['A', 'An', 'The', 'No article'], answer: 2, explain: 'A specific success → "the".' },
      { q: 'He is ___ HR executive.', options: ['a', 'an', 'the', 'no article'], answer: 1, explain: '"HR" begins with the vowel sound "aitch".' },
      { q: 'She has ___ three years of experience.', options: ['a', 'an', 'the', 'no article'], answer: 3, explain: 'No article before a plural number phrase.' },
      { q: 'We review the logs on ___ weekly basis.', options: ['a', 'an', 'the', 'no article'], answer: 0, explain: 'Fixed phrase: "on a weekly basis".' },
      { q: 'He wants to become ___ UX designer.', options: ['a', 'an', 'the', 'no article'], answer: 0, explain: '"UX" begins with a "yoo" consonant sound.' },
    ],
  },

  // ───────────────────────── 3. Tenses ─────────────────────────
  {
    key: 'tenses',
    lessons: [
      {
        id: 'l3-perfect-continuous',
        title: 'Perfect Continuous Tenses',
        summary: 'Duration up to a point in the present, past or future.',
        minutes: 6,
        intro: '*Perfect continuous* tenses focus on how long an action has continued up to a certain point. Form: has/have/had/will have + been + -ing.',
        rules: [
          { title: 'Present perfect continuous', text: 'Started in the past, still continuing.', examples: ['I *have been working* here for three years.'] },
          { title: 'Past perfect continuous', text: 'Continued up to a past moment.', examples: ['She *had been waiting* for an hour when the bus came.'] },
          { title: 'Future perfect continuous', text: 'Will have continued up to a future moment.', examples: ['By May, we *will have been running* this project for a year.'] },
        ],
      },
      {
        id: 'l3-twelve-tenses',
        title: 'The 12 Tense Forms at a Glance',
        summary: 'Present, Past and Future in all four aspects.',
        minutes: 8,
        intro: 'English has 3 times (present, past, future) × 4 aspects (simple, continuous, perfect, perfect continuous) = *12 tense forms*. Here is each one with the verb "work".',
        rules: [
          { title: 'Present — simple / continuous', text: 'Habits / now.', examples: ['I *work*.', 'I *am working*.'] },
          { title: 'Present — perfect / perfect continuous', text: 'Result now / duration until now.', examples: ['I *have worked*.', 'I *have been working*.'] },
          { title: 'Past — simple / continuous', text: 'Finished / in progress in the past.', examples: ['I *worked*.', 'I *was working*.'] },
          { title: 'Past — perfect / perfect continuous', text: 'Earlier past / duration until a past point.', examples: ['I *had worked*.', 'I *had been working*.'] },
          { title: 'Future — simple / continuous', text: 'Future fact / in progress in the future.', examples: ['I *will work*.', 'I *will be working*.'] },
          { title: 'Future — perfect / perfect continuous', text: 'Done before / duration until a future point.', examples: ['I *will have worked*.', 'I *will have been working*.'] },
        ],
        tip: 'Ask two questions to pick a tense: *When?* (present / past / future) and *How?* (simple fact, in progress, completed, or duration).',
      },
      {
        id: 'l3-sequence-of-tenses',
        title: 'Sequence of Tenses',
        summary: 'Keeping tenses consistent in complex sentences.',
        minutes: 5,
        intro: 'When the main verb is in the past, the verb in the dependent clause usually moves into a past form as well.',
        rules: [
          { title: 'Past main verb → past in the clause', text: '', examples: ['He *said* that he *was* busy.', 'I *knew* she *had left*.'] },
          { title: 'Universal truths stay present', text: '', examples: ['The teacher said that the earth *moves* around the sun.'] },
          { title: 'Do not mix tenses without reason', text: 'Keep one time frame in a paragraph.', examples: ['I *opened* the file and *found* the error. (not: …and find the error)'] },
        ],
      },
    ],
    exam: [
      { q: 'She ___ for this company since 2020.', options: ['works', 'has been working', 'is working', 'worked'], answer: 1, explain: 'Duration from the past until now → present perfect continuous.' },
      { q: 'They ___ for two hours when the power went off.', options: ['have been studying', 'had been studying', 'were study', 'will have studied'], answer: 1, explain: 'Duration up to a past moment → past perfect continuous.' },
      { q: 'Which is the future perfect?', options: ['I will work', 'I will be working', 'I will have worked', 'I will have been working'], answer: 2, explain: 'will have + V3.' },
      { q: 'Which is the past continuous?', options: ['I worked', 'I was working', 'I had worked', 'I have been working'], answer: 1, explain: 'was/were + -ing.' },
      { q: 'He told me that he ___ tired.', options: ['is', 'was', 'will be', 'has been'], answer: 1, explain: 'Past main verb → past in the clause.' },
      { q: 'Our teacher said that the sun ___ in the east.', options: ['rose', 'rises', 'had risen', 'was rising'], answer: 1, explain: 'A universal truth stays in the present.' },
      { q: 'By next year, I ___ here for a decade.', options: ['will work', 'will have been working', 'am working', 'had worked'], answer: 1, explain: 'Duration up to a future point → future perfect continuous.' },
    ],
  },

  // ───────────────────────── 4. Prepositions ─────────────────────────
  {
    key: 'prepositions',
    lessons: [
      {
        id: 'l3-dependent-prepositions',
        title: 'Dependent Prepositions in Business English',
        summary: 'Noun, verb and adjective + preposition pairs used at work.',
        minutes: 6,
        intro: 'Professional English uses many *dependent prepositions*. Getting them right makes emails and interviews sound fluent.',
        rules: [
          { title: 'Noun + preposition', text: 'increase in, demand for, reason for, solution to, experience in.', examples: ['an *increase in* sales', 'a *solution to* the problem'] },
          { title: 'Verb + preposition', text: 'comply with, consist of, focus on, specialise in, report to.', examples: ['The team *reports to* the CTO.', 'The kit *consists of* five parts.'] },
          { title: 'Adjective + preposition', text: 'familiar with, eligible for, capable of, responsible for.', examples: ['I am *familiar with* Agile.', 'You are *eligible for* the bonus.'] },
        ],
        mistakes: [
          { wrong: 'I have experience on Java.', right: 'I have experience in Java.', why: '"Experience" takes "in".' },
          { wrong: 'The solution of this problem…', right: 'The solution to this problem…', why: '"Solution" takes "to".' },
        ],
      },
      {
        id: 'l3-phrasal-verbs',
        title: 'Phrasal Verbs at Work',
        summary: 'follow up, carry out, put off, look into…',
        minutes: 6,
        intro: 'A *phrasal verb* is a verb + particle with a new meaning. They are very common in spoken and email English.',
        rules: [
          { title: 'Common workplace phrasal verbs', text: '', examples: ['*follow up* = check again later', '*look into* = investigate', '*put off* = postpone', '*carry out* = perform', '*figure out* = understand / solve'] },
          { title: 'Separable verbs', text: 'Pronoun goes in the middle.', examples: ['Please *fill* the form *in*. → Please *fill it in*. (not: fill in it)'] },
        ],
      },
    ],
    exam: [
      { q: 'There has been an increase ___ demand.', options: ['of', 'in', 'on', 'at'], answer: 1, explain: '"Increase in" + the thing that increased.' },
      { q: 'She has five years of experience ___ data analytics.', options: ['on', 'in', 'at', 'with'], answer: 1, explain: '"Experience in" a field.' },
      { q: 'All employees must comply ___ the policy.', options: ['to', 'with', 'by', 'for'], answer: 1, explain: '"Comply with".' },
      { q: 'We need a solution ___ this issue.', options: ['of', 'for', 'to', 'at'], answer: 2, explain: '"Solution to".' },
      { q: 'I will ___ the matter and get back to you.', options: ['look into', 'look after', 'look up to', 'look on'], answer: 0, explain: '"Look into" = investigate.' },
      { q: 'The meeting has been ___ until Friday.', options: ['put on', 'put off', 'put out', 'put up'], answer: 1, explain: '"Put off" = postpone.' },
      { q: 'Choose the correct sentence.', options: ['Please fill in it.', 'Please fill it in.', 'Please in fill it.', 'Please fill it.'], answer: 1, explain: 'With a pronoun, separate the phrasal verb.' },
    ],
  },

  // ───────────────────────── 5. Sentence Formation ─────────────────────────
  {
    key: 'sentence-formation',
    lessons: [
      {
        id: 'l3-indirect-questions',
        title: 'Indirect & Embedded Questions',
        summary: 'Polite questions: "Could you tell me where…"',
        minutes: 5,
        intro: 'In an *indirect question*, the question is inside a polite phrase, and the word order goes back to a statement (subject + verb).',
        rules: [
          { title: 'Statement word order', text: 'Polite phrase + WH word + subject + verb.', examples: ['Where is the lab? → Could you tell me *where the lab is*?', 'When does it start? → Do you know *when it starts*?'] },
          { title: 'Yes/No → if / whether', text: '', examples: ['Is he available? → Could you check *if he is available*?'] },
        ],
        mistakes: [
          { wrong: 'Can you tell me where is the HR office?', right: 'Can you tell me where the HR office is?', why: 'Indirect questions use statement word order.' },
        ],
      },
      {
        id: 'l3-parallelism',
        title: 'Parallel Structure & Run-on Sentences',
        summary: 'Balanced lists and correctly joined clauses.',
        minutes: 5,
        intro: '*Parallel structure* means items in a list or comparison use the same grammatical form. A *run-on* joins sentences without proper punctuation.',
        rules: [
          { title: 'Same form in lists', text: '', examples: ['I like *coding*, *testing* and *deploying*. (not: …and to deploy)'] },
          { title: 'Fix run-ons', text: 'Use a full stop, a semicolon, or comma + conjunction.', examples: ['The server crashed*;* we restarted it.', 'The server crashed*, so* we restarted it.'] },
        ],
      },
      {
        id: 'l3-inversion',
        title: 'Inversion for Emphasis',
        summary: 'Never have I…, Not only… but also…',
        minutes: 5,
        intro: 'After some negative or limiting words at the start of a sentence, the helping verb comes *before* the subject. This is formal and emphatic.',
        rules: [
          { title: 'Negative adverbs', text: 'Never, Rarely, Seldom, Hardly.', examples: ['*Never have I* seen such a result.', '*Rarely does she* miss a deadline.'] },
          { title: 'Not only… but also', text: '', examples: ['*Not only did he* finish early, but he also helped others.'] },
        ],
      },
    ],
    exam: [
      { q: 'Could you tell me where ___?', options: ['is the station', 'the station is', 'does the station', 'station is the'], answer: 1, explain: 'Indirect question → statement order.' },
      { q: 'Do you know ___ the class starts?', options: ['what time does', 'what time', 'what time do', 'when does'], answer: 1, explain: '"Do you know what time the class starts?"' },
      { q: 'Please check ___ the manager is free.', options: ['that', 'if', 'what', 'is'], answer: 1, explain: 'Yes/No indirect question → "if / whether".' },
      { q: 'Choose the parallel sentence.', options: ['She likes reading, to write and painting.', 'She likes reading, writing and painting.', 'She likes to read, writing and paint.', 'She likes read, write and painting.'], answer: 1, explain: 'All three items in -ing form.' },
      { q: 'Which is a run-on sentence?', options: ['I was late, so I took a cab.', 'I was late I took a cab.', 'I was late; I took a cab.', 'Because I was late, I took a cab.'], answer: 1, explain: 'Two clauses with no punctuation or conjunction.' },
      { q: 'Never ___ such a confident speaker.', options: ['I have seen', 'have I seen', 'I saw', 'seen I have'], answer: 1, explain: 'Inversion after "Never".' },
      { q: 'Not only ___ the exam, but she also topped it.', options: ['she passed', 'did she pass', 'she did pass', 'passed she'], answer: 1, explain: 'Inversion after "Not only".' },
    ],
  },

  // ───────────────────────── 6. Essential Grammar ─────────────────────────
  {
    key: 'essential-grammar',
    lessons: [
      {
        id: 'l3-passive-all',
        title: 'Active & Passive Voice (All Tenses)',
        summary: 'Passive forms in continuous, perfect and modal sentences.',
        minutes: 7,
        intro: 'Passive = *be (in the right tense) + past participle*. Use it when the action matters more than the doer — common in reports and formal writing.',
        rules: [
          { title: 'Continuous', text: 'is/are/was/were being + V3.', examples: ['The server *is being updated*.', 'The road *was being repaired*.'] },
          { title: 'Perfect', text: 'has/have/had been + V3.', examples: ['The bug *has been fixed*.', 'The files *had been deleted*.'] },
          { title: 'Modals', text: 'modal + be + V3.', examples: ['The form *must be submitted* by Friday.', 'It *can be done*.'] },
        ],
      },
      {
        id: 'l3-reported-speech',
        title: 'Direct & Indirect Speech',
        summary: 'Reporting what someone said — tense, pronoun and time changes.',
        minutes: 7,
        intro: 'In *indirect (reported) speech*, we report someone\'s words without quotation marks. When the reporting verb is past, the tense usually moves one step back.',
        rules: [
          { title: 'Tense backshift', text: 'present → past, past → past perfect, will → would, can → could.', examples: ['"I am busy." → He said (that) he *was* busy.', '"I will call." → She said she *would* call.'] },
          { title: 'Pronoun & time changes', text: 'today → that day, tomorrow → the next day, here → there.', examples: ['"I will come tomorrow." → He said he would come *the next day*.'] },
          { title: 'Questions and commands', text: 'asked if / asked + WH; told / asked + to + verb.', examples: ['"Are you ready?" → She asked *if I was* ready.', '"Sit down." → He told me *to sit* down.'] },
        ],
      },
      {
        id: 'l3-conditionals-2-3',
        title: 'Second, Third & Mixed Conditionals',
        summary: 'Unreal present and unreal past.',
        minutes: 6,
        intro: '*Second conditional* = imaginary present/future. *Third conditional* = imaginary past (regrets). *Mixed* = past condition, present result.',
        rules: [
          { title: 'Second conditional', text: 'If + past simple, would + base verb.', examples: ['If I *had* more time, I *would learn* French.', 'If I *were* you, I *would accept* the offer.'] },
          { title: 'Third conditional', text: 'If + had + V3, would have + V3.', examples: ['If I *had studied*, I *would have passed*.'] },
          { title: 'Mixed conditional', text: 'If + had + V3, would + base verb (now).', examples: ['If I *had taken* the job, I *would be* in Bangalore now.'] },
        ],
      },
      {
        id: 'l3-advanced-modals',
        title: 'Modals of Past Deduction & Regret',
        summary: 'must have, might have, should have, could have.',
        minutes: 5,
        intro: '*Modal + have + past participle* talks about the past: guesses, regrets and missed chances.',
        rules: [
          { title: 'Deduction', text: 'must have (sure) / might have (possible) / can\'t have (impossible).', examples: ['He *must have left* — his bag is gone.', 'She *can\'t have seen* the mail; she was offline.'] },
          { title: 'Regret / criticism', text: 'should have / shouldn\'t have.', examples: ['I *should have prepared* better.'] },
          { title: 'Missed possibility', text: 'could have.', examples: ['You *could have asked* me for help.'] },
        ],
      },
    ],
    exam: [
      { q: 'Passive: "They are painting the office."', options: ['The office is painted.', 'The office is being painted.', 'The office was painting.', 'The office has painted.'], answer: 1, explain: 'Present continuous passive → is being + V3.' },
      { q: 'Passive: "Someone has stolen my bike."', options: ['My bike was stolen.', 'My bike has been stolen.', 'My bike has stolen.', 'My bike is stealing.'], answer: 1, explain: 'Present perfect passive → has been + V3.' },
      { q: 'He said, "I am tired." → He said that he ___ tired.', options: ['is', 'was', 'has been', 'will be'], answer: 1, explain: 'present → past.' },
      { q: 'She said, "I will help you." → She said she ___ help me.', options: ['will', 'would', 'shall', 'can'], answer: 1, explain: 'will → would.' },
      { q: '"Are you coming?" he asked. → He asked ___.', options: ['if I was coming', 'was I coming', 'if was I coming', 'that I am coming'], answer: 0, explain: 'Yes/No question → if + statement order.' },
      { q: 'If I ___ you, I would take the offer.', options: ['am', 'was being', 'were', 'had be'], answer: 2, explain: 'Second conditional uses "were" for advice.' },
      { q: 'If she had left earlier, she ___ the train.', options: ['would catch', 'would have caught', 'will catch', 'had caught'], answer: 1, explain: 'Third conditional → would have + V3.' },
      { q: 'The lights are off. They ___ gone home.', options: ['must have', 'should have', 'can\'t have', 'would'], answer: 0, explain: 'A confident deduction about the past → "must have".' },
    ],
  },
]
