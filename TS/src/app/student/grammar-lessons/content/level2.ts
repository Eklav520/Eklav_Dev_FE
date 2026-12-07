import type { GrammarModule } from '../grammarContent'

/**
 * Level 2 · Intermediate — the six modules at the next depth.
 * Text markup: *word* is highlighted in the lesson.
 */
export const LEVEL2_MODULES: GrammarModule[] = [
  // ───────────────────────── 1. Parts of Speech ─────────────────────────
  {
    key: 'parts-of-speech',
    lessons: [
      {
        id: 'l2-countable-uncountable',
        title: 'Countable & Uncountable Nouns',
        summary: 'Which nouns can be counted and the words that go with them.',
        minutes: 6,
        intro: '*Countable nouns* can be counted (one idea, two ideas). *Uncountable nouns* cannot be counted and have no plural (information, advice, equipment).',
        rules: [
          { title: 'Uncountable nouns have no plural', text: 'No -s and no a/an.', examples: ['some *advice*', 'a lot of *information*', 'new *furniture*'] },
          { title: 'many / few vs much / little', text: 'many, few, a few → countable; much, little, a little → uncountable.', examples: ['*many* emails, *few* mistakes', '*much* time, *little* money'] },
          { title: 'Counting uncountable nouns', text: 'Use a unit: a piece of, a cup of, an item of.', examples: ['a *piece of* advice', 'two *items of* luggage'] },
        ],
        mistakes: [
          { wrong: 'She gave me many informations.', right: 'She gave me a lot of information.', why: '"Information" is uncountable.' },
          { wrong: 'I need an advice.', right: 'I need some advice / a piece of advice.', why: '"Advice" is uncountable.' },
        ],
        tip: 'Common uncountable nouns at work: advice, information, equipment, furniture, luggage, feedback, knowledge, software.',
      },
      {
        id: 'l2-pronoun-types',
        title: 'Reflexive & Possessive Pronouns',
        summary: 'myself, yourself… and mine, yours, its.',
        minutes: 5,
        intro: '*Reflexive pronouns* (myself, yourself, himself, herself, itself, ourselves, themselves) are used when the subject and object are the same. *Possessive pronouns* (mine, yours, his, hers, ours, theirs) replace "possessive + noun".',
        rules: [
          { title: 'Reflexive', text: 'Subject and object are the same person.', examples: ['I taught *myself* Python.', 'They introduced *themselves*.'] },
          { title: 'Possessive pronouns', text: 'Stand alone without a noun.', examples: ['This laptop is *mine*.', 'Is this bag *yours*?'] },
          { title: 'its vs it\'s', text: 'its = belonging to it; it\'s = it is.', examples: ['The company changed *its* logo.', '*It\'s* a good plan.'] },
        ],
        mistakes: [
          { wrong: 'Myself Ravi from Guntur.', right: 'I am Ravi, from Guntur.', why: '"Myself" cannot be the subject of a sentence.' },
          { wrong: 'The dog wagged it\'s tail.', right: 'The dog wagged its tail.', why: 'Possessive "its" has no apostrophe.' },
        ],
      },
      {
        id: 'l2-comparison',
        title: 'Degrees of Comparison',
        summary: 'Comparing with -er / -est and more / most.',
        minutes: 5,
        intro: 'Adjectives have three degrees: *positive* (tall), *comparative* (taller) and *superlative* (tallest).',
        rules: [
          { title: 'Short adjectives', text: 'Add -er / -est.', examples: ['fast → *faster* → *the fastest*', 'big → *bigger* → *the biggest*'] },
          { title: 'Long adjectives', text: 'Use more / most.', examples: ['important → *more important* → *the most important*'] },
          { title: 'Irregular forms', text: 'Learn these by heart.', examples: ['good → *better* → *the best*', 'bad → *worse* → *the worst*'] },
          { title: 'than / the', text: 'Comparative + than; the + superlative.', examples: ['She is *taller than* me.', 'He is *the best* in the class.'] },
        ],
        mistakes: [
          { wrong: 'This is more better.', right: 'This is better.', why: 'Do not use "more" with an -er form.' },
        ],
      },
      {
        id: 'l2-conjunction-types',
        title: 'Coordinating & Subordinating Conjunctions',
        summary: 'Joining equal ideas and dependent ideas.',
        minutes: 5,
        intro: '*Coordinating conjunctions* (for, and, nor, but, or, yet, so — "FANBOYS") join equal parts. *Subordinating conjunctions* (because, although, when, if, unless, while) start a dependent clause.',
        rules: [
          { title: 'FANBOYS', text: 'Join two complete sentences with a comma + conjunction.', examples: ['I was tired, *yet* I finished the report.'] },
          { title: 'Subordinating', text: 'The clause cannot stand alone.', examples: ['*Although* it rained, the event continued.', 'Call me *when* you reach.'] },
        ],
        mistakes: [
          { wrong: 'Although he worked hard, but he failed.', right: 'Although he worked hard, he failed.', why: 'Do not use "although" and "but" together.' },
        ],
      },
    ],
    exam: [
      { q: 'Choose the correct sentence.', options: ['I need some informations.', 'I need some information.', 'I need an information.', 'I need many information.'], answer: 1, explain: '"Information" is uncountable.' },
      { q: 'How ___ money do you have?', options: ['many', 'much', 'few', 'a few'], answer: 1, explain: '"Money" is uncountable → "much".' },
      { q: 'They prepared ___ for the interview.', options: ['theirself', 'themself', 'themselves', 'theirselves'], answer: 2, explain: 'Plural reflexive → "themselves".' },
      { q: 'The company announced ___ results.', options: ['it\'s', 'its', 'its\'', 'it'], answer: 1, explain: 'Possessive "its" — no apostrophe.' },
      { q: 'This route is ___ than the highway.', options: ['short', 'more short', 'shorter', 'shortest'], answer: 2, explain: 'Short adjective comparative → "shorter".' },
      { q: 'She is ___ student in the batch.', options: ['the better', 'the best', 'best', 'more best'], answer: 1, explain: 'Superlative of "good" → "the best".' },
      { q: '___ he was ill, he attended the meeting.', options: ['But', 'Because', 'Although', 'So'], answer: 2, explain: 'Contrast in a dependent clause → "Although".' },
      { q: 'Choose the correct sentence.', options: ['Although it was late, but we continued.', 'Although it was late, we continued.', 'Although it was late, so we continued.', 'It was late, although but we continued.'], answer: 1, explain: 'Use only one conjunction.' },
    ],
  },

  // ───────────────────────── 2. Articles ─────────────────────────
  {
    key: 'articles',
    lessons: [
      {
        id: 'l2-articles-countability',
        title: 'Articles with Countable & Uncountable Nouns',
        summary: 'Choosing a / an / the / no article by noun type.',
        minutes: 5,
        intro: 'Singular countable nouns *always* need a determiner (a, an, the, my, this…). Plural and uncountable nouns take *the* when specific and *no article* when general.',
        rules: [
          { title: 'Singular countable', text: 'Never alone.', examples: ['I have *a* laptop. (not: I have laptop)'] },
          { title: 'General vs specific', text: 'General → no article; specific → the.', examples: ['*Coffee* keeps me awake.', '*The coffee* in our canteen is good.'] },
        ],
        mistakes: [
          { wrong: 'He is good engineer.', right: 'He is a good engineer.', why: 'A singular countable noun needs an article.' },
        ],
      },
      {
        id: 'l2-the-special-uses',
        title: 'Special Uses of "The"',
        summary: 'Superlatives, ordinals, groups and instruments.',
        minutes: 5,
        intro: 'Some patterns always take *the*.',
        rules: [
          { title: 'Superlatives and ordinals', text: 'the best, the first, the last, the only.', examples: ['She is *the* best speaker.', 'This is *the* first time.'] },
          { title: 'Groups and nationalities', text: 'the + adjective for a group of people.', examples: ['*the* rich, *the* poor', '*the* Japanese'] },
          { title: 'Musical instruments', text: 'play the + instrument.', examples: ['He plays *the* guitar.'] },
        ],
      },
      {
        id: 'l2-articles-places',
        title: 'Articles with Names & Places',
        summary: 'When place names take "the".',
        minutes: 5,
        intro: 'Most single names take no article, but some names always take *the*.',
        rules: [
          { title: 'No article', text: 'Most countries, cities, lakes, single mountains, streets.', examples: ['India', 'Mumbai', 'Mount Everest', 'MG Road'] },
          { title: 'With the', text: 'Rivers, oceans, seas, mountain ranges, plural or "union/republic" countries.', examples: ['*the* Ganga', '*the* Indian Ocean', '*the* Himalayas', '*the* USA', '*the* UK'] },
        ],
        mistakes: [
          { wrong: 'He lives in the India.', right: 'He lives in India.', why: 'Most country names take no article.' },
        ],
      },
    ],
    exam: [
      { q: 'She is ___ excellent manager.', options: ['a', 'an', 'the', 'no article'], answer: 1, explain: 'Singular countable, vowel sound → "an".' },
      { q: '___ milk in this packet has gone bad.', options: ['A', 'An', 'The', 'No article'], answer: 2, explain: 'Specific milk → "the".' },
      { q: 'This is ___ best day of my life.', options: ['a', 'an', 'the', 'no article'], answer: 2, explain: 'Superlative → "the".' },
      { q: 'He plays ___ violin beautifully.', options: ['a', 'an', 'the', 'no article'], answer: 2, explain: 'play the + instrument.' },
      { q: '___ Ganga flows through Varanasi.', options: ['A', 'An', 'The', 'No article'], answer: 2, explain: 'Names of rivers take "the": "the Ganga".' },
      { q: 'My cousin lives in ___ USA.', options: ['a', 'an', 'the', 'no article'], answer: 2, explain: '"States" (a plural/union name) → "the USA".' },
      { q: 'She was born in ___ Kerala.', options: ['a', 'the', 'an', 'no article'], answer: 3, explain: 'Most state and city names take no article.' },
    ],
  },

  // ───────────────────────── 3. Tenses ─────────────────────────
  {
    key: 'tenses',
    lessons: [
      {
        id: 'l2-present-continuous-perfect',
        title: 'Present Continuous & Present Perfect',
        summary: 'Actions happening now, and past actions linked to now.',
        minutes: 6,
        intro: '*Present continuous* (am/is/are + -ing) is for actions happening now or temporary situations. *Present perfect* (has/have + past participle) is for past actions with a result now, or experiences without a specific time.',
        rules: [
          { title: 'Present continuous', text: 'Now / around now / future arrangements.', examples: ['I *am attending* a webinar.', 'She *is meeting* the client tomorrow.'] },
          { title: 'Present perfect — result now', text: 'The time is not important; the result is.', examples: ['I *have finished* the report.', 'He *has lost* his ID card.'] },
          { title: 'Present perfect — experience', text: 'ever / never / already / yet / just.', examples: ['*Have* you *ever visited* Goa?', 'I *have* just *sent* the mail.'] },
        ],
        mistakes: [
          { wrong: 'I have finished it yesterday.', right: 'I finished it yesterday.', why: 'A finished past time (yesterday) needs the simple past.' },
          { wrong: 'I am knowing the answer.', right: 'I know the answer.', why: 'State verbs (know, like, want) are not normally used in continuous forms.' },
        ],
      },
      {
        id: 'l2-past-continuous-perfect',
        title: 'Past Continuous & Past Perfect',
        summary: 'Background actions and the "earlier past".',
        minutes: 6,
        intro: '*Past continuous* (was/were + -ing) describes an action in progress in the past. *Past perfect* (had + past participle) shows an action that happened before another past action.',
        rules: [
          { title: 'Past continuous + simple past', text: 'Long action interrupted by a short one.', examples: ['I *was cooking* when the phone *rang*.'] },
          { title: 'Past perfect', text: 'The earlier of two past actions.', examples: ['When we reached, the train *had left*.', 'She *had submitted* the form before the deadline.'] },
        ],
      },
      {
        id: 'l2-future-continuous-perfect',
        title: 'Future Continuous & Future Perfect',
        summary: 'Actions in progress and completed in the future.',
        minutes: 5,
        intro: '*Future continuous* (will be + -ing) shows an action in progress at a future time. *Future perfect* (will have + past participle) shows an action completed before a future time.',
        rules: [
          { title: 'Future continuous', text: 'In progress at a future moment.', examples: ['This time tomorrow, I *will be travelling* to Delhi.'] },
          { title: 'Future perfect', text: 'Finished by a future time — often with "by".', examples: ['By June, I *will have completed* my degree.'] },
        ],
      },
    ],
    exam: [
      { q: 'Please be quiet. The baby ___.', options: ['sleeps', 'is sleeping', 'slept', 'has slept'], answer: 1, explain: 'Happening now → present continuous.' },
      { q: 'I ___ my homework. Can I go out now?', options: ['finish', 'have finished', 'finishing', 'had finish'], answer: 1, explain: 'Past action with a result now → present perfect.' },
      { q: 'Choose the correct sentence.', options: ['I have seen him yesterday.', 'I saw him yesterday.', 'I had see him yesterday.', 'I have saw him yesterday.'], answer: 1, explain: '"Yesterday" → simple past.' },
      { q: 'She ___ TV when I called her.', options: ['watched', 'was watching', 'has watched', 'watches'], answer: 1, explain: 'Background action → past continuous.' },
      { q: 'By the time I arrived, the meeting ___.', options: ['already started', 'has already started', 'had already started', 'was start'], answer: 2, explain: 'The earlier past action → past perfect.' },
      { q: 'At 8 p.m. tonight, I ___ for my exam.', options: ['will study', 'will be studying', 'studied', 'have studied'], answer: 1, explain: 'In progress at a future time → future continuous.' },
      { q: 'By 2027, she ___ her MBA.', options: ['will complete', 'will have completed', 'completes', 'has completed'], answer: 1, explain: 'Completed before a future time → future perfect.' },
    ],
  },

  // ───────────────────────── 4. Prepositions ─────────────────────────
  {
    key: 'prepositions',
    lessons: [
      {
        id: 'l2-since-for-by-until',
        title: 'Since, For, By & Until',
        summary: 'Prepositions for duration and deadlines.',
        minutes: 5,
        intro: '*Since* + a starting point; *for* + a length of time; *by* = not later than; *until* = up to that time.',
        rules: [
          { title: 'since vs for', text: 'since 2022 / since Monday; for two years / for a week.', examples: ['I have worked here *since* 2022.', 'I have worked here *for* two years.'] },
          { title: 'by vs until', text: 'by = deadline; until = continuing up to a time.', examples: ['Submit the form *by* Friday.', 'The office is open *until* 6 p.m.'] },
        ],
        mistakes: [
          { wrong: 'I am waiting since two hours.', right: 'I have been waiting for two hours.', why: 'A duration takes "for", and the tense should be present perfect continuous.' },
        ],
      },
      {
        id: 'l2-prep-movement',
        title: 'Prepositions of Movement',
        summary: 'across, through, along, over, past.',
        minutes: 4,
        intro: 'These prepositions describe the *path* of movement.',
        rules: [
          { title: 'across / through', text: 'across = side to side on a surface; through = inside, from one end to the other.', examples: ['walk *across* the road', 'drive *through* the tunnel'] },
          { title: 'along / past / over', text: 'along = following a line; past = going by; over = above / to the other side.', examples: ['walk *along* the beach', 'drive *past* the school', 'jump *over* the wall'] },
        ],
      },
      {
        id: 'l2-prep-collocations',
        title: 'Common Preposition Collocations',
        summary: 'Fixed pairs like interested in, good at, depend on.',
        minutes: 6,
        intro: 'Many adjectives and verbs are followed by a *fixed preposition*. These must be learned as pairs.',
        rules: [
          { title: 'Adjective + preposition', text: 'interested in, good at, afraid of, responsible for, aware of.', examples: ['She is *interested in* data science.', 'He is *good at* public speaking.'] },
          { title: 'Verb + preposition', text: 'depend on, listen to, apply for, agree with, wait for.', examples: ['It *depends on* the client.', 'I *applied for* the job.'] },
        ],
        mistakes: [
          { wrong: 'I am interested on this role.', right: 'I am interested in this role.', why: '"Interested" takes "in".' },
          { wrong: 'Please discuss about the issue.', right: 'Please discuss the issue.', why: '"Discuss" takes a direct object, no "about".' },
        ],
      },
    ],
    exam: [
      { q: 'I have lived here ___ 2019.', options: ['for', 'since', 'from', 'by'], answer: 1, explain: 'A starting point → "since".' },
      { q: 'She has been studying ___ three hours.', options: ['since', 'for', 'until', 'by'], answer: 1, explain: 'A duration → "for".' },
      { q: 'Please submit the assignment ___ Monday.', options: ['until', 'by', 'since', 'for'], answer: 1, explain: 'A deadline → "by".' },
      { q: 'The train went ___ a long tunnel.', options: ['across', 'through', 'along', 'over'], answer: 1, explain: 'Inside, from end to end → "through".' },
      { q: 'He is very good ___ mathematics.', options: ['in', 'on', 'at', 'for'], answer: 2, explain: '"Good at" is a fixed pair.' },
      { q: 'The result depends ___ your effort.', options: ['of', 'on', 'in', 'from'], answer: 1, explain: '"Depend on" is a fixed pair.' },
      { q: 'Choose the correct sentence.', options: ['Let us discuss about the plan.', 'Let us discuss the plan.', 'Let us discuss on the plan.', 'Let us discuss for the plan.'], answer: 1, explain: '"Discuss" needs no preposition.' },
    ],
  },

  // ───────────────────────── 5. Sentence Formation ─────────────────────────
  {
    key: 'sentence-formation',
    lessons: [
      {
        id: 'l2-compound-sentences',
        title: 'Compound Sentences',
        summary: 'Joining two complete ideas.',
        minutes: 5,
        intro: 'A *compound sentence* joins two independent clauses with a comma + FANBOYS conjunction, or with a semicolon.',
        rules: [
          { title: 'Comma + conjunction', text: 'Clause, + and/but/or/so + clause.', examples: ['The client called, *but* I was in a meeting.'] },
          { title: 'Semicolon', text: 'Two closely related clauses without a conjunction.', examples: ['The deadline is tomorrow*;* we must finish today.'] },
        ],
        mistakes: [
          { wrong: 'I was tired, I went home.', right: 'I was tired, so I went home.', why: 'Two sentences joined only by a comma is a "comma splice".' },
        ],
      },
      {
        id: 'l2-complex-sentences',
        title: 'Complex Sentences',
        summary: 'A main clause with a dependent clause.',
        minutes: 5,
        intro: 'A *complex sentence* has one main clause and at least one dependent clause, joined by because, although, when, if, which, who…',
        rules: [
          { title: 'Dependent clause first', text: 'Use a comma after it.', examples: ['*When the session ends,* please share the slides.'] },
          { title: 'Dependent clause second', text: 'Usually no comma.', examples: ['Please share the slides *when the session ends*.'] },
          { title: 'Relative clauses', text: 'who / which / that add information about a noun.', examples: ['The candidate *who scored highest* got the job.'] },
        ],
      },
      {
        id: 'l2-question-tags',
        title: 'Question Tags',
        summary: '…, isn\'t it? / …, don\'t you?',
        minutes: 5,
        intro: 'A *question tag* is a short question at the end of a sentence, used to check information or ask for agreement. Positive sentence → negative tag; negative sentence → positive tag.',
        rules: [
          { title: 'Same helping verb', text: 'Repeat the helping verb (or do/does/did).', examples: ['You are coming, *aren\'t you*?', 'She works here, *doesn\'t she*?'] },
          { title: 'Negative sentence → positive tag', text: '', examples: ['He didn\'t call, *did he*?', 'They can\'t swim, *can they*?'] },
          { title: 'Special cases', text: 'I am → aren\'t I? / Let\'s → shall we?', examples: ['I am late, *aren\'t I*?', 'Let\'s start, *shall we*?'] },
        ],
      },
    ],
    exam: [
      { q: 'Choose the correct compound sentence.', options: ['It rained, we stayed home.', 'It rained, so we stayed home.', 'It rained so, we stayed home.', 'It rained we stayed, home.'], answer: 1, explain: 'Comma + conjunction joins two clauses.' },
      { q: 'Which sentence is complex?', options: ['I came and I saw.', 'I came because you called.', 'I came, but you left.', 'I came; you left.'], answer: 1, explain: '"Because you called" is a dependent clause.' },
      { q: 'The laptop ___ I bought last week is very fast.', options: ['who', 'which', 'whom', 'whose'], answer: 1, explain: '"Which" refers to things.' },
      { q: 'You are a student, ___?', options: ['are you', 'aren\'t you', 'isn\'t it', 'don\'t you'], answer: 1, explain: 'Positive sentence with "are" → "aren\'t you".' },
      { q: 'She doesn\'t eat meat, ___?', options: ['doesn\'t she', 'does she', 'is she', 'isn\'t she'], answer: 1, explain: 'Negative sentence → positive tag.' },
      { q: 'Let\'s begin the class, ___?', options: ['shall we', 'will we', 'don\'t we', 'let we'], answer: 0, explain: '"Let\'s" takes "shall we".' },
      { q: 'I am right, ___?', options: ['am not I', 'aren\'t I', 'isn\'t I', 'don\'t I'], answer: 1, explain: '"I am" takes "aren\'t I".' },
    ],
  },

  // ───────────────────────── 6. Essential Grammar ─────────────────────────
  {
    key: 'essential-grammar',
    lessons: [
      {
        id: 'l2-modals',
        title: 'Modals: Permission, Possibility & Obligation',
        summary: 'may, might, could, have to, need to.',
        minutes: 6,
        intro: 'Modals change the strength of what we say. Polite requests and careful language use these modals often.',
        rules: [
          { title: 'Permission / requests', text: 'can (informal), could / may (polite).', examples: ['*Could* you share the file?', '*May* I leave early today?'] },
          { title: 'Possibility', text: 'may / might / could = perhaps.', examples: ['It *might* rain later.', 'The client *may* call today.'] },
          { title: 'Obligation', text: 'must (speaker\'s rule), have to (external rule), don\'t have to (not necessary).', examples: ['I *have to* reach by 9 — office rule.', 'You *don\'t have to* print it.'] },
        ],
        mistakes: [
          { wrong: 'You must not to smoke here.', right: 'You must not smoke here.', why: 'No "to" after a modal.' },
        ],
      },
      {
        id: 'l2-sva-tricky',
        title: 'Subject-Verb Agreement: Tricky Cases',
        summary: 'each, everyone, either/or, along with.',
        minutes: 6,
        intro: 'Some subjects look plural but are grammatically *singular*.',
        rules: [
          { title: 'each / every / everyone / nobody', text: 'Always singular.', examples: ['Each student *has* a laptop.', 'Everyone *is* ready.'] },
          { title: 'either…or / neither…nor', text: 'The verb agrees with the nearer subject.', examples: ['Neither the manager nor the *employees were* informed.'] },
          { title: 'along with / as well as', text: 'Agrees with the first subject.', examples: ['The *teacher*, along with the students, *is* here.'] },
          { title: 'One of the + plural noun', text: 'Singular verb.', examples: ['*One* of my friends *lives* in Pune.'] },
        ],
      },
      {
        id: 'l2-passive-basics',
        title: 'Active & Passive (Simple Tenses)',
        summary: 'Focusing on the action instead of the doer.',
        minutes: 6,
        intro: 'In the *passive voice*, the object of the active sentence becomes the subject. Form: be + past participle (+ by + doer).',
        rules: [
          { title: 'Simple present', text: 'am / is / are + V3.', examples: ['They clean the lab daily. → The lab *is cleaned* daily.'] },
          { title: 'Simple past', text: 'was / were + V3.', examples: ['Ravi wrote the report. → The report *was written* by Ravi.'] },
          { title: 'Simple future', text: 'will be + V3.', examples: ['We will announce the results. → The results *will be announced*.'] },
        ],
      },
      {
        id: 'l2-conditionals-0-1',
        title: 'Zero & First Conditional',
        summary: 'Facts and real future possibilities with "if".',
        minutes: 5,
        intro: '*Zero conditional* = general truths (if + present, present). *First conditional* = real future possibilities (if + present, will + base verb).',
        rules: [
          { title: 'Zero conditional', text: 'If + present, present.', examples: ['If you heat ice, it *melts*.'] },
          { title: 'First conditional', text: 'If + present, will + base verb.', examples: ['If you practise daily, you *will improve*.'] },
        ],
        mistakes: [
          { wrong: 'If it will rain, we will cancel.', right: 'If it rains, we will cancel.', why: 'Do not use "will" in the if-clause.' },
        ],
      },
    ],
    exam: [
      { q: '___ you please close the door?', options: ['Must', 'Could', 'Should', 'Have to'], answer: 1, explain: 'A polite request → "Could".' },
      { q: 'Take an umbrella. It ___ rain later.', options: ['must', 'might', 'has to', 'should to'], answer: 1, explain: 'Possibility → "might".' },
      { q: 'Tomorrow is a holiday. You ___ come to office.', options: ['mustn\'t', 'don\'t have to', 'can\'t to', 'must'], answer: 1, explain: 'Not necessary → "don\'t have to".' },
      { q: 'Each of the students ___ a project.', options: ['have', 'has', 'are having', 'were'], answer: 1, explain: '"Each" is singular.' },
      { q: 'The manager, along with his team, ___ attending.', options: ['are', 'is', 'were', 'have'], answer: 1, explain: 'Agrees with "the manager".' },
      { q: 'Passive: "They built the bridge in 2010."', options: ['The bridge built in 2010.', 'The bridge was built in 2010.', 'The bridge is built in 2010.', 'The bridge has build in 2010.'], answer: 1, explain: 'Simple past passive → was + V3.' },
      { q: 'If you ___ hard, you will pass.', options: ['will study', 'study', 'studied', 'studying'], answer: 1, explain: 'First conditional → if + present.' },
      { q: 'If you mix red and white, you ___ pink.', options: ['get', 'will got', 'got', 'would get'], answer: 0, explain: 'A general truth → zero conditional.' },
    ],
  },
]
