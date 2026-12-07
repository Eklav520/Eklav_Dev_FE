import type { GrammarModule } from '../grammarContent'

/**
 * Level 1 · Beginner — the six modules at foundation depth.
 * Text markup: *word* is highlighted in the lesson.
 */
export const LEVEL1_MODULES: GrammarModule[] = [
  // ───────────────────────── 1. Parts of Speech ─────────────────────────
  {
    key: 'parts-of-speech',
    lessons: [
      {
        id: 'l1-nouns',
        title: 'Nouns',
        summary: 'Words that name people, places, things and ideas.',
        minutes: 5,
        intro: 'A *noun* is a naming word. Everything you can see, touch, or think about has a name — that name is a noun. Nouns are usually the subject or the object of a sentence.',
        rules: [
          { title: 'Common and proper nouns', text: 'A common noun is a general name (city, company). A proper noun is a specific name and always starts with a capital letter.', examples: ['I live in a *city*. → I live in *Hyderabad*.', 'She works for a *company*. → She works for *Infosys*.'] },
          { title: 'Singular and plural', text: 'Most nouns add -s or -es for plural. Some change completely.', examples: ['one *book* → two *books*', 'one *box* → two *boxes*', 'one *child* → two *children*', 'one *person* → many *people*'] },
          { title: 'Abstract nouns', text: 'Names of ideas, feelings and qualities that you cannot touch.', examples: ['*Honesty* is important.', 'Her *confidence* helped her in the interview.'] },
        ],
        mistakes: [
          { wrong: 'I met two persons yesterday.', right: 'I met two people yesterday.', why: 'The usual plural of "person" is "people".' },
          { wrong: 'I live in hyderabad.', right: 'I live in Hyderabad.', why: 'Proper nouns (names) always start with a capital letter.' },
        ],
      },
      {
        id: 'l1-pronouns',
        title: 'Pronouns',
        summary: 'Words that replace nouns so we do not repeat them.',
        minutes: 5,
        intro: 'A *pronoun* takes the place of a noun. Instead of saying "Ravi is late because Ravi missed the bus", we say "Ravi is late because *he* missed the bus".',
        rules: [
          { title: 'Subject pronouns', text: 'Used before the verb, as the doer: I, you, he, she, it, we, they.', examples: ['*She* is my classmate.', '*They* finished the project.'] },
          { title: 'Object pronouns', text: 'Used after the verb or a preposition: me, you, him, her, it, us, them.', examples: ['The teacher called *me*.', 'Please send the file to *them*.'] },
          { title: 'Possessive words', text: 'Show ownership: my, your, his, her, its, our, their (before a noun) and mine, yours, ours, theirs (alone).', examples: ['This is *my* bag.', 'This bag is *mine*.'] },
        ],
        mistakes: [
          { wrong: 'Me and Priya went to the library.', right: 'Priya and I went to the library.', why: 'Use the subject pronoun "I" before the verb, and name the other person first.' },
          { wrong: 'This pen is your.', right: 'This pen is yours.', why: 'When no noun follows, use the possessive pronoun "yours".' },
        ],
      },
      {
        id: 'l1-verbs',
        title: 'Verbs',
        summary: 'Action words and being words — the heart of every sentence.',
        minutes: 5,
        intro: 'A *verb* shows an action (run, write, speak) or a state (is, seem, have). Every complete sentence needs at least one verb.',
        rules: [
          { title: 'Action verbs', text: 'Show what someone or something does.', examples: ['She *writes* emails every morning.', 'We *played* cricket yesterday.'] },
          { title: 'Being verbs (am / is / are / was / were)', text: 'Connect the subject to more information about it.', examples: ['I *am* a student.', 'They *were* in the lab.'] },
          { title: 'Helping verbs', text: 'Work with a main verb to make tenses, questions and negatives (do, does, did, have, will, can).', examples: ['I *do* not know.', 'She *has* finished.', 'We *will* call you.'] },
        ],
        mistakes: [
          { wrong: 'He go to college daily.', right: 'He goes to college daily.', why: 'With he / she / it in the present, add -s or -es to the verb.' },
          { wrong: 'She is know the answer.', right: 'She knows the answer.', why: 'Do not put "is" before a simple present action verb.' },
        ],
      },
      {
        id: 'l1-adjectives',
        title: 'Adjectives',
        summary: 'Describing words that tell us more about nouns.',
        minutes: 4,
        intro: 'An *adjective* describes a noun — what kind, which one, or how many. Adjectives usually come before the noun or after "be".',
        rules: [
          { title: 'Before the noun', text: 'Place the adjective just before the noun it describes.', examples: ['a *smart* student', 'a *long* meeting'] },
          { title: 'After be / look / seem', text: 'Adjectives can also come after these linking verbs.', examples: ['The room is *clean*.', 'You look *tired*.'] },
          { title: 'Adjectives do not change for plural', text: 'English adjectives have no plural form.', examples: ['a *new* laptop → two *new* laptops'] },
        ],
        mistakes: [
          { wrong: 'She bought two news phones.', right: 'She bought two new phones.', why: 'Adjectives never take -s for plural.' },
        ],
      },
      {
        id: 'l1-adverbs',
        title: 'Adverbs',
        summary: 'Words that describe how, when, where and how often.',
        minutes: 4,
        intro: 'An *adverb* describes a verb, an adjective or another adverb. Many adverbs end in -ly (slowly, clearly), but not all (fast, well, soon, here).',
        rules: [
          { title: 'Adverbs of manner (how)', text: 'Usually adjective + -ly.', examples: ['She speaks *clearly*.', 'He drives *carefully*.'] },
          { title: 'Adverbs of time and place', text: 'Tell when or where.', examples: ['I will call you *tomorrow*.', 'Please sit *here*.'] },
          { title: 'Adverbs of frequency', text: 'always, usually, often, sometimes, never — placed before the main verb but after "be".', examples: ['I *always* check my email.', 'She is *never* late.'] },
        ],
        mistakes: [
          { wrong: 'He sings good.', right: 'He sings well.', why: '"Good" is an adjective. To describe the verb "sings", use the adverb "well".' },
        ],
      },
      {
        id: 'l1-conjunctions-interjections',
        title: 'Conjunctions & Interjections',
        summary: 'Joining words, and words that show sudden feelings.',
        minutes: 4,
        intro: 'A *conjunction* joins words or sentences (and, but, or, so, because). An *interjection* is a short word that shows a sudden feeling (Wow!, Oh!, Oops!).',
        rules: [
          { title: 'and / but / or / so', text: 'and = adds, but = contrast, or = choice, so = result.', examples: ['I like tea *and* coffee.', 'I studied hard, *but* I was nervous.', 'It was raining, *so* we stayed inside.'] },
          { title: 'because', text: 'Gives a reason.', examples: ['She was absent *because* she was ill.'] },
          { title: 'Interjections', text: 'Usually at the start, followed by "!" or a comma.', examples: ['*Wow!* That is a great score.', '*Oh,* I forgot my ID card.'] },
        ],
      },
    ],
    exam: [
      { q: 'Which word is a proper noun?', options: ['city', 'Chennai', 'river', 'student'], answer: 1, explain: '"Chennai" is the name of a specific place, so it is a proper noun.' },
      { q: 'Choose the correct plural: one child → two ___', options: ['childs', 'childes', 'children', 'childrens'], answer: 2, explain: '"Children" is the irregular plural of "child".' },
      { q: '___ and I are in the same class.', options: ['Me', 'Him', 'She', 'Her'], answer: 2, explain: 'A subject pronoun is needed before the verb: "She and I".' },
      { q: 'The manager called ___ into the cabin.', options: ['I', 'we', 'he', 'us'], answer: 3, explain: 'After a verb, use an object pronoun: "us".' },
      { q: 'He ___ to the gym every day.', options: ['go', 'goes', 'going', 'gone'], answer: 1, explain: 'With "he" in the simple present, add -es: "goes".' },
      { q: 'Find the adjective: "She gave a clear answer."', options: ['She', 'gave', 'clear', 'answer'], answer: 2, explain: '"Clear" describes the noun "answer".' },
      { q: 'Choose the correct sentence.', options: ['He speaks English good.', 'He speaks English well.', 'He speaks good English well.', 'He good speaks English.'], answer: 1, explain: '"Well" is the adverb that describes the verb "speaks".' },
      { q: 'I was tired, ___ I went to bed early.', options: ['but', 'or', 'so', 'because'], answer: 2, explain: '"So" shows the result of being tired.' },
    ],
  },

  // ───────────────────────── 2. Articles ─────────────────────────
  {
    key: 'articles',
    lessons: [
      {
        id: 'l1-a-an',
        title: 'A and An',
        summary: 'Using a / an with singular countable nouns.',
        minutes: 4,
        intro: '*A* and *an* mean "one" or "any one". Use them only with singular countable nouns, when you mention something for the first time or in general.',
        rules: [
          { title: 'A before a consonant sound', text: 'The choice depends on the first sound, not the first letter.', examples: ['*a* book', '*a* university (sounds like "yoo")', '*a* one-day course (sounds like "wun")'] },
          { title: 'An before a vowel sound', text: 'Use "an" when the next word begins with a vowel sound.', examples: ['*an* apple', '*an* hour (the h is silent)', '*an* MBA (sounds like "em")'] },
          { title: 'Jobs and roles', text: 'Use a / an when saying what someone is.', examples: ['She is *an* engineer.', 'He wants to be *a* teacher.'] },
        ],
        mistakes: [
          { wrong: 'He is a honest man.', right: 'He is an honest man.', why: '"Honest" begins with a vowel sound because the h is silent.' },
          { wrong: 'She is engineer.', right: 'She is an engineer.', why: 'A singular job title needs "a" or "an".' },
        ],
      },
      {
        id: 'l1-the',
        title: 'The',
        summary: 'Using "the" for specific, known things.',
        minutes: 4,
        intro: '*The* is used when both the speaker and listener know which thing is meant — because it was mentioned before, or because there is only one.',
        rules: [
          { title: 'Second mention', text: 'First time: a / an. After that: the.', examples: ['I bought *a* laptop. *The* laptop is very fast.'] },
          { title: 'Only one / unique things', text: 'Use "the" for things there is only one of.', examples: ['*the* sun', '*the* moon', '*the* Prime Minister'] },
          { title: 'Specific things', text: 'When it is clear which one we mean.', examples: ['Please close *the* door.', 'Where are *the* keys?'] },
        ],
        mistakes: [
          { wrong: 'Sun rises in the east.', right: 'The sun rises in the east.', why: 'There is only one sun, so we use "the".' },
        ],
      },
      {
        id: 'l1-zero-article',
        title: 'Zero Article',
        summary: 'When we use no article at all.',
        minutes: 4,
        intro: 'Sometimes no article is needed. This is called the *zero article*. It is common with plural and uncountable nouns used in general, and with many names.',
        rules: [
          { title: 'General plurals and uncountable nouns', text: 'No article when you talk about things in general.', examples: ['*Dogs* are loyal.', '*Water* is important for life.'] },
          { title: 'Names, languages, subjects', text: 'Most names of people, cities, countries, languages and subjects take no article.', examples: ['*Ravi* lives in *Pune*.', 'She speaks *Telugu*.', 'I like *mathematics*.'] },
          { title: 'Fixed phrases', text: 'go to school / go to bed / by bus / at home / at night.', examples: ['I go to *college* by *bus*.', 'She is at *home*.'] },
        ],
        mistakes: [
          { wrong: 'The honesty is the best policy.', right: 'Honesty is the best policy.', why: 'Abstract nouns used in general take no article.' },
        ],
      },
    ],
    exam: [
      { q: 'She is ___ honest girl.', options: ['a', 'an', 'the', 'no article'], answer: 1, explain: '"Honest" starts with a vowel sound (silent h).' },
      { q: 'He studies at ___ university in Delhi.', options: ['a', 'an', 'the', 'no article'], answer: 0, explain: '"University" starts with a "yoo" consonant sound.' },
      { q: 'I saw a cat. ___ cat was black.', options: ['A', 'An', 'The', 'No article'], answer: 2, explain: 'Second mention of the same cat → "the".' },
      { q: '___ moon looks bright tonight.', options: ['A', 'An', 'The', 'No article'], answer: 2, explain: 'There is only one moon → "the".' },
      { q: 'I go to college by ___ bus.', options: ['a', 'an', 'the', 'no article'], answer: 3, explain: '"By bus" is a fixed phrase with no article.' },
      { q: 'She wants to become ___ doctor.', options: ['a', 'an', 'the', 'no article'], answer: 0, explain: 'A singular job with a consonant sound → "a".' },
      { q: '___ water is necessary for life.', options: ['A', 'An', 'The', 'No article'], answer: 3, explain: 'Uncountable noun in a general sense → no article.' },
    ],
  },

  // ───────────────────────── 3. Tenses ─────────────────────────
  {
    key: 'tenses',
    lessons: [
      {
        id: 'l1-simple-present',
        title: 'Simple Present',
        summary: 'Habits, routines and facts.',
        minutes: 5,
        intro: 'The *simple present* is used for things that happen regularly and for facts that are always true. Form: subject + base verb (+ s/es for he, she, it).',
        rules: [
          { title: 'Habits and routines', text: 'Often with always, usually, every day.', examples: ['I *wake* up at 6 a.m.', 'She *goes* to the gym every evening.'] },
          { title: 'Facts', text: 'Things that are generally true.', examples: ['Water *boils* at 100 °C.', 'The earth *moves* around the sun.'] },
          { title: 'Negatives and questions', text: 'Use do / does + base verb.', examples: ['He *does not like* coffee.', '*Do* you *live* here?'] },
        ],
        mistakes: [
          { wrong: 'She don\'t know the answer.', right: 'She doesn\'t know the answer.', why: 'With he / she / it, use "does not".' },
          { wrong: 'Does he works here?', right: 'Does he work here?', why: 'After "does", use the base verb without -s.' },
        ],
      },
      {
        id: 'l1-simple-past',
        title: 'Simple Past',
        summary: 'Finished actions in the past.',
        minutes: 5,
        intro: 'The *simple past* talks about actions that started and finished in the past, often with a time: yesterday, last week, in 2023.',
        rules: [
          { title: 'Regular verbs', text: 'Add -ed.', examples: ['I *worked* yesterday.', 'They *visited* Mysore last year.'] },
          { title: 'Irregular verbs', text: 'Have their own past forms — learn them.', examples: ['go → *went*', 'write → *wrote*', 'buy → *bought*'] },
          { title: 'Negatives and questions', text: 'Use did + base verb.', examples: ['I *did not go* to class.', '*Did* you *finish* the work?'] },
        ],
        mistakes: [
          { wrong: 'I did not went there.', right: 'I did not go there.', why: 'After "did", always use the base verb.' },
          { wrong: 'Yesterday I go to the bank.', right: 'Yesterday I went to the bank.', why: '"Yesterday" shows the past, so use the past form.' },
        ],
      },
      {
        id: 'l1-simple-future',
        title: 'Simple Future',
        summary: 'Will and going to for the future.',
        minutes: 4,
        intro: 'Use *will* + base verb for decisions made now, promises and predictions. Use *be going to* + base verb for plans you have already made.',
        rules: [
          { title: 'will', text: 'Instant decisions, promises, predictions.', examples: ['I *will help* you.', 'It *will rain* today.'] },
          { title: 'be going to', text: 'Plans and intentions.', examples: ['I *am going to study* for the exam tonight.', 'They *are going to buy* a car.'] },
        ],
        mistakes: [
          { wrong: 'I will to call you.', right: 'I will call you.', why: 'No "to" after "will".' },
        ],
      },
    ],
    exam: [
      { q: 'She ___ to music every evening.', options: ['listen', 'listens', 'listened', 'listening'], answer: 1, explain: 'A habit with "she" → simple present with -s.' },
      { q: 'Water ___ at 100 °C.', options: ['boil', 'boils', 'boiled', 'is boil'], answer: 1, explain: 'A fact → simple present; "water" takes -s.' },
      { q: '___ you play cricket?', options: ['Does', 'Do', 'Did you', 'Are'], answer: 1, explain: 'Question with "you" in the present → "Do".' },
      { q: 'We ___ the movie last night.', options: ['watch', 'watches', 'watched', 'will watch'], answer: 2, explain: '"Last night" → simple past.' },
      { q: 'I did not ___ the email.', options: ['saw', 'see', 'seen', 'sees'], answer: 1, explain: 'After "did not", use the base verb.' },
      { q: 'Don\'t worry, I ___ you with the project.', options: ['help', 'helped', 'will help', 'am help'], answer: 2, explain: 'A promise/offer made now → "will help".' },
      { q: 'Look at the clouds! It ___ rain.', options: ['is going to', 'go to', 'will to', 'going'], answer: 0, explain: 'A prediction based on evidence → "is going to".' },
    ],
  },

  // ───────────────────────── 4. Prepositions ─────────────────────────
  {
    key: 'prepositions',
    lessons: [
      {
        id: 'l1-prep-time',
        title: 'Prepositions of Time',
        summary: 'in, on and at for time.',
        minutes: 4,
        intro: 'English uses *at* for exact times, *on* for days and dates, and *in* for longer periods.',
        rules: [
          { title: 'at', text: 'Exact times and some fixed expressions.', examples: ['*at* 9 a.m.', '*at* night', '*at* the weekend (UK)'] },
          { title: 'on', text: 'Days and dates.', examples: ['*on* Monday', '*on* 15 August', '*on* my birthday'] },
          { title: 'in', text: 'Months, years, seasons and parts of the day.', examples: ['*in* May', '*in* 2025', '*in* the morning'] },
        ],
        mistakes: [
          { wrong: 'The meeting is on 10 a.m.', right: 'The meeting is at 10 a.m.', why: 'Use "at" for clock times.' },
          { wrong: 'I was born on 2004.', right: 'I was born in 2004.', why: 'Use "in" for years.' },
        ],
      },
      {
        id: 'l1-prep-place',
        title: 'Prepositions of Place',
        summary: 'in, on, at, under, between and next to.',
        minutes: 4,
        intro: 'Prepositions of place tell us *where* something is.',
        rules: [
          { title: 'in / on / at', text: 'in = inside, on = on a surface, at = a point or place.', examples: ['The pen is *in* the bag.', 'The book is *on* the table.', 'She is *at* the bus stop.'] },
          { title: 'under / above / between / next to', text: 'Show position compared with something else.', examples: ['The cat is *under* the chair.', 'The bank is *between* the school and the hospital.', 'Sit *next to* me.'] },
        ],
      },
      {
        id: 'l1-prep-direction',
        title: 'Direction & Movement',
        summary: 'to, into, from, out of and towards.',
        minutes: 4,
        intro: 'Prepositions of movement show *where something is going*.',
        rules: [
          { title: 'to / from', text: 'to = destination, from = starting point.', examples: ['I travel *from* Guntur *to* Chennai.'] },
          { title: 'into / out of', text: 'Moving inside or outside something.', examples: ['She walked *into* the room.', 'He got *out of* the car.'] },
          { title: 'towards / across', text: 'towards = in the direction of; across = from one side to the other.', examples: ['He ran *towards* the gate.', 'We walked *across* the road.'] },
        ],
        mistakes: [
          { wrong: 'I am going to home.', right: 'I am going home.', why: '"Home" does not take "to" after verbs of movement.' },
        ],
      },
    ],
    exam: [
      { q: 'The class starts ___ 9 o\'clock.', options: ['in', 'on', 'at', 'by'], answer: 2, explain: 'Exact time → "at".' },
      { q: 'We have a holiday ___ Friday.', options: ['in', 'on', 'at', 'to'], answer: 1, explain: 'Days → "on".' },
      { q: 'She was born ___ 2005.', options: ['in', 'on', 'at', 'by'], answer: 0, explain: 'Years → "in".' },
      { q: 'The keys are ___ the table.', options: ['on', 'at', 'into', 'to'], answer: 0, explain: 'On a surface → "on".' },
      { q: 'The post office is ___ the bank and the school.', options: ['among', 'between', 'into', 'across'], answer: 1, explain: 'Between two things → "between".' },
      { q: 'He walked ___ the classroom and sat down.', options: ['into', 'at', 'on', 'from'], answer: 0, explain: 'Moving inside → "into".' },
      { q: 'After work, I go ___.', options: ['to home', 'at home', 'home', 'in home'], answer: 2, explain: '"Go home" — no preposition before "home".' },
    ],
  },

  // ───────────────────────── 5. Sentence Formation ─────────────────────────
  {
    key: 'sentence-formation',
    lessons: [
      {
        id: 'l1-svo',
        title: 'Subject, Verb, Object',
        summary: 'The basic word order of an English sentence.',
        minutes: 4,
        intro: 'Most English sentences follow the order *Subject → Verb → Object (S-V-O)*. The subject does the action, the verb is the action, and the object receives it.',
        rules: [
          { title: 'S + V + O', text: 'Keep this order in statements.', examples: ['*Ravi* (S) *writes* (V) *code* (O).', '*She* (S) *bought* (V) *a phone* (O).'] },
          { title: 'Place and time come after', text: 'Usual order: S + V + O + place + time.', examples: ['I met my friend *at the canteen yesterday*.'] },
        ],
        mistakes: [
          { wrong: 'Yesterday a phone I bought.', right: 'I bought a phone yesterday.', why: 'Keep subject-verb-object order; put time at the end.' },
        ],
      },
      {
        id: 'l1-negatives',
        title: 'Negative Sentences',
        summary: 'Making sentences negative with not.',
        minutes: 4,
        intro: 'To make a sentence negative, add *not* after a helping verb (am, is, are, was, were, do, does, did, will, can).',
        rules: [
          { title: 'With be', text: 'be + not.', examples: ['I am *not* ready.', 'They were *not* late.'] },
          { title: 'With other verbs', text: 'do / does / did + not + base verb.', examples: ['I *do not* eat meat.', 'She *does not* drive.', 'We *did not* win.'] },
          { title: 'Contractions', text: 'In speech: isn\'t, aren\'t, don\'t, doesn\'t, didn\'t, won\'t, can\'t.', examples: ['He *isn\'t* here.', 'I *won\'t* be late.'] },
        ],
      },
      {
        id: 'l1-yes-no-questions',
        title: 'Yes / No Questions',
        summary: 'Questions that are answered with yes or no.',
        minutes: 4,
        intro: 'Move the helping verb *before* the subject to make a yes/no question.',
        rules: [
          { title: 'With be', text: 'Be + subject + …?', examples: ['*Are* you a student?', '*Was* she at home?'] },
          { title: 'With other verbs', text: 'Do / Does / Did + subject + base verb?', examples: ['*Do* you like coding?', '*Did* he call you?'] },
          { title: 'Short answers', text: 'Answer with the same helping verb.', examples: ['Yes, I *do*. / No, he *didn\'t*.'] },
        ],
        mistakes: [
          { wrong: 'You are coming?', right: 'Are you coming?', why: 'In a written question, put the helping verb before the subject.' },
        ],
      },
      {
        id: 'l1-wh-questions',
        title: 'WH Questions',
        summary: 'What, where, when, who, why and how.',
        minutes: 5,
        intro: '*WH questions* ask for information. Form: WH word + helping verb + subject + main verb?',
        rules: [
          { title: 'Question words', text: 'what (thing), where (place), when (time), who (person), why (reason), how (way).', examples: ['*Where* do you live?', '*Why* are you late?', '*How* did you learn English?'] },
          { title: 'Who as the subject', text: 'When "who" is the subject, no do/does/did is needed.', examples: ['*Who* called you?', '*Who* wrote this report?'] },
        ],
        mistakes: [
          { wrong: 'Where you are going?', right: 'Where are you going?', why: 'The helping verb comes before the subject.' },
          { wrong: 'What you did yesterday?', right: 'What did you do yesterday?', why: 'Use did + base verb in past questions.' },
        ],
      },
    ],
    exam: [
      { q: 'Choose the correct word order.', options: ['Coffee I like.', 'I coffee like.', 'I like coffee.', 'Like I coffee.'], answer: 2, explain: 'Subject + verb + object.' },
      { q: 'Make it negative: "She plays chess."', options: ['She not plays chess.', 'She does not play chess.', 'She does not plays chess.', 'She is not play chess.'], answer: 1, explain: 'does not + base verb.' },
      { q: 'Choose the correct question.', options: ['You are ready?', 'Are you ready?', 'Ready are you?', 'Do you are ready?'], answer: 1, explain: 'Be + subject for questions.' },
      { q: '___ he finish the work yesterday?', options: ['Does', 'Did', 'Do', 'Was'], answer: 1, explain: 'Past question → "Did" + base verb.' },
      { q: '___ do you live? — In Vijayawada.', options: ['What', 'When', 'Where', 'Who'], answer: 2, explain: 'The answer is a place → "Where".' },
      { q: 'Choose the correct question.', options: ['What you want?', 'What do you want?', 'What does you want?', 'What you do want?'], answer: 1, explain: 'WH word + do + subject + base verb.' },
      { q: '___ broke the window? — Ravi did.', options: ['Who', 'Whom', 'Which', 'Why'], answer: 0, explain: '"Who" asks about the person who did the action.' },
    ],
  },

  // ───────────────────────── 6. Essential Grammar ─────────────────────────
  {
    key: 'essential-grammar',
    lessons: [
      {
        id: 'l1-basic-modals',
        title: 'Can, Must and Should',
        summary: 'Basic modal verbs for ability, rules and advice.',
        minutes: 5,
        intro: '*Modal verbs* add meaning to the main verb. They are followed by the base verb and never take -s.',
        rules: [
          { title: 'can — ability / permission', text: 'can + base verb.', examples: ['I *can speak* three languages.', '*Can* I *come* in?'] },
          { title: 'must — rules / strong need', text: 'must + base verb.', examples: ['You *must wear* your ID card.'] },
          { title: 'should — advice', text: 'should + base verb.', examples: ['You *should practise* every day.'] },
        ],
        mistakes: [
          { wrong: 'She cans drive.', right: 'She can drive.', why: 'Modal verbs never take -s.' },
          { wrong: 'You should to rest.', right: 'You should rest.', why: 'No "to" after a modal verb.' },
        ],
      },
      {
        id: 'l1-sva-basics',
        title: 'Subject-Verb Agreement',
        summary: 'Singular subject → singular verb; plural subject → plural verb.',
        minutes: 4,
        intro: 'The verb must *agree* with its subject. A singular subject takes a singular verb; a plural subject takes a plural verb.',
        rules: [
          { title: 'Singular vs plural', text: 'he/she/it + verb-s; I/you/we/they + base verb.', examples: ['The student *studies*.', 'The students *study*.'] },
          { title: 'is / are, was / were', text: 'is/was with singular, are/were with plural.', examples: ['The book *is* new.', 'The books *are* new.'] },
          { title: 'There is / There are', text: 'Agrees with the noun that follows.', examples: ['There *is* a pen.', 'There *are* two pens.'] },
        ],
      },
    ],
    exam: [
      { q: 'I ___ swim very well.', options: ['can', 'cans', 'can to', 'am can'], answer: 0, explain: 'can + base verb, no -s.' },
      { q: 'Students ___ carry their ID cards. It is a rule.', options: ['can', 'must', 'should to', 'musts'], answer: 1, explain: 'A rule → "must".' },
      { q: 'You look tired. You ___ take a break.', options: ['should', 'must to', 'can to', 'shoulds'], answer: 0, explain: 'Advice → "should" + base verb.' },
      { q: 'My brother ___ in Bangalore.', options: ['work', 'works', 'working', 'are working'], answer: 1, explain: 'Singular subject → verb with -s.' },
      { q: 'The children ___ playing outside.', options: ['is', 'was', 'are', 'has'], answer: 2, explain: 'Plural subject → "are".' },
      { q: 'There ___ many students in the hall.', options: ['is', 'are', 'was', 'has'], answer: 1, explain: '"Many students" is plural → "are".' },
    ],
  },
]
