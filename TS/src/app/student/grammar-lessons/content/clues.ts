/**
 * "Clues to spot it" for each lesson — short, practical hints shown in the
 * Explanation block. Keyed by lesson id. Markup: *asterisks* highlight a word.
 */
export const LESSON_CLUES: Record<string, string[]> = {
  /* ── Level 1 ── */
  'l1-nouns': [
    `If you can put *a*, *an* or *the* before a word, it is probably a noun — *a book*, *the city*.`,
    `Names of specific people, places and companies start with a capital letter — *Priya*, *Hyderabad*, *Infosys*.`,
    `Words ending in *-ness*, *-ment*, *-tion* or *-ity* are usually nouns — *happiness*, *payment*, *education*.`,
  ],
  'l1-pronouns': [
    `The doer takes *I / he / she / we / they*; after a verb or preposition use *me / him / her / us / them*.`,
    `Remove the other person to test: "Priya and *I* went" → "*I* went" sounds right.`,
    `No noun after it? Use *mine*, *yours*, *ours*, *theirs* — "This pen is *yours*."`,
  ],
  'l1-verbs': [
    `Change the time: if the word changes form (*walk → walked*), it is a verb.`,
    `Every complete sentence needs at least one verb.`,
    `Helping verbs (*do, have, will, can*) come before the main verb: "She *has* finished."`,
  ],
  'l1-adjectives': [
    `Adjectives answer *what kind?*, *which one?* or *how many?* about a noun.`,
    `They come before the noun (*a smart student*) or after *be / look / seem* (*She looks happy*).`,
    `Never add -s to an adjective: *good students*, not *goods students*.`,
  ],
  'l1-adverbs': [
    `Adverbs answer *how?*, *when?*, *where?* or *how often?* about a verb.`,
    `Many adverbs are adjective + *-ly*: *quick → quickly*, *careful → carefully*.`,
    `*always, usually, never* go before the main verb but after *be*: "She *always* arrives early", "He is *never* late."`,
  ],
  'l1-conjunctions-interjections': [
    `*and* adds, *but* contrasts, *or* gives a choice, *so* shows a result, *because* gives a reason.`,
    `Interjections show a sudden feeling and often end with *!* — *Wow!*, *Oops!*`,
    `Use one joining word per pair: "*Although* it rained, we went" — not "Although… but".`,
  ],
  'l1-a-an': [
    `Listen to the first *sound*, not the letter: *an hour* (silent h), *a university* ("you" sound).`,
    `Use *a / an* for one thing mentioned for the first time — "I saw *a* dog."`,
    `Jobs need an article: "She is *an* engineer", not "She is engineer".`,
  ],
  'l1-the': [
    `First mention → *a / an*; second mention → *the*: "I bought *a* laptop. *The* laptop is fast."`,
    `Only one exists? Use *the* — *the sun*, *the internet*, *the CEO of our company*.`,
    `If the listener knows exactly which one you mean, use *the*.`,
  ],
  'l1-zero-article': [
    `Talking about things in general (plural or uncountable)? No article — "*Books* are useful."`,
    `No article before names, languages and school subjects — *Ravi*, *English*, *Maths*.`,
    `Fixed phrases have no article: *go to school*, *at home*, *by bus*, *have lunch*.`,
  ],
  'l1-simple-present': [
    `Look for routine words: *every day, always, usually, often, on Mondays*.`,
    `With *he / she / it*, add *-s / -es* to the verb: *she works*, *he watches*.`,
    `After *does / doesn't*, the verb goes back to its base form: "Does she *work*?", "He doesn't *play*."`,
  ],
  'l1-simple-past': [
    `Look for finished-time words: *yesterday, last week, ago, in 2020*.`,
    `Regular verbs add *-ed* (*worked*); irregular verbs change (*go → went*, *buy → bought*).`,
    `After *did / didn't*, use the base verb: "Did you *go*?", not "Did you went?"`,
  ],
  'l1-simple-future': [
    `Deciding now, promising or predicting? Use *will* — "I'll help you."`,
    `Already planned, or clear evidence now? Use *be going to* — "I'm going to apply next week."`,
    `After *will*, always use the base verb: *will go*, never *will goes*.`,
  ],
  'l1-prep-time': [
    `*at* for exact times (*at 5 pm*), *on* for days and dates (*on Monday*), *in* for months, years and longer periods (*in June*).`,
    `Think small → big: *at* (a point) → *on* (a day) → *in* (a month or year).`,
    `No preposition before *next, last, this, every*: "I'll call you *next week*."`,
  ],
  'l1-prep-place': [
    `*in* = inside an area (*in the room*), *on* = on a surface (*on the table*), *at* = a point (*at the bus stop*).`,
    `*between* is for two things; *among* is for more than two.`,
    `*under* = lower than, *above* = higher than something.`,
  ],
  'l1-prep-direction': [
    `*to* = towards a destination; *into* = entering inside: "She walked *into* the office."`,
    `*from* marks the starting point, *to* the end point: "*from* Chennai *to* Delhi".`,
    `*across* = from one side to the other; *out of* = leaving the inside of something.`,
  ],
  'l1-svo': [
    `Find the doer, then the action, then what receives it: *Ravi* (S) *wrote* (V) *a report* (O).`,
    `Place comes before time: "I met him *at the office* *yesterday*."`,
    `Keep the verb and its object together: "I like *coffee* very much", not "I like very much coffee".`,
  ],
  'l1-negatives': [
    `With *am / is / are / was / were*, just add *not*: "She is *not* ready."`,
    `With other verbs, use *don't / doesn't / didn't* + base verb: "He *doesn't* know."`,
    `Only one negative per sentence: "I *don't* have *any* money", not "I don't have no money".`,
  ],
  'l1-yes-no-questions': [
    `With *be*, swap the subject and verb: "You are ready" → "*Are* you ready?"`,
    `With other verbs, start with *Do / Does / Did* + base verb: "*Does* she *work* here?"`,
    `Short answers repeat the helping verb: "Yes, I *do*." / "No, she *isn't*."`,
  ],
  'l1-wh-questions': [
    `Pattern: WH-word + helping verb + subject + main verb — "Where *do you work*?"`,
    `*who* (person), *what* (thing), *where* (place), *when* (time), *why* (reason), *how* (way).`,
    `When *who* is the subject, no *do / does / did*: "*Who called* you?"`,
  ],
  'l1-basic-modals': [
    `After *can, must, should*, use the base verb — no *to*, no *-s*: "She *can speak* French."`,
    `*can* = ability or permission, *must* = a rule or strong need, *should* = advice.`,
    `*can't* = not able, *mustn't* = not allowed, *shouldn't* = not a good idea.`,
  ],
  'l1-sva-basics': [
    `Singular subject → singular verb (*He is*, *She works*); plural subject → plural verb (*They are*, *They work*).`,
    `Find the real subject and ignore the words in between: "The list *of items* *is* ready."`,
    `With *There is / There are*, look at the noun after it: "There *is* a problem", "There *are* two problems."`,
  ],

  /* ── Level 2 ── */
  'l2-countable-uncountable': [
    `Can you put a number before it? Countable (*two chairs*). If not, uncountable (*information, advice, furniture*).`,
    `*many / few* go with countable nouns; *much / little* go with uncountable nouns.`,
    `Never add -s to uncountable nouns — say *pieces of advice*, *items of luggage*.`,
  ],
  'l2-pronoun-types': [
    `Use a reflexive pronoun (*myself, herself*) when the doer and receiver are the same: "She taught *herself*."`,
    `*its* = belonging to it; *it's* = *it is / it has*. If "it is" fits, write *it's*.`,
    `Possessive pronouns never take an apostrophe: *yours, ours, theirs*.`,
  ],
  'l2-comparison': [
    `Short adjectives add *-er / -est* (*tall, taller, the tallest*); long ones use *more / most* (*more useful*).`,
    `Comparing two things → *than*; one out of a group → *the* + superlative.`,
    `Never double up: *better*, not *more better*.`,
  ],
  'l2-conjunction-types': [
    `FANBOYS (*for, and, nor, but, or, yet, so*) join two equal sentences — put a comma before them.`,
    `*because, although, when, if, since* start a clause that cannot stand alone.`,
    `If that clause comes first, add a comma: "*Although* it rained, we went."`,
  ],
  'l2-articles-countability': [
    `A singular countable noun always needs a word before it — *a, an, the, my, this*.`,
    `General statements use plural or uncountable nouns with no article — "*Computers* are useful."`,
    `A specific thing the listener knows → *the*: "*The* computers in our lab are new."`,
  ],
  'l2-the-special-uses': [
    `Superlatives and ordinals take *the*: *the best*, *the first*, *the last*.`,
    `*the* + adjective names a group of people: *the poor*, *the elderly*.`,
    `Instruments take *the* (*play the guitar*), sports don't (*play cricket*).`,
  ],
  'l2-articles-places': [
    `Most single names have no article: *India, Mumbai, Mount Everest*.`,
    `Plural names, unions, rivers, seas and oceans take *the*: *the USA, the UK, the Himalayas, the Ganga*.`,
    `Words like *republic*, *kingdom*, *states* or *of* in a name → use *the*.`,
  ],
  'l2-present-continuous-perfect': [
    `Happening now or around now → present continuous: *now, at the moment, currently*.`,
    `Past action with a result now, or life experience → present perfect: *already, yet, ever, never, just*.`,
    `No present perfect with a finished time: "I *saw* him yesterday", not "I have seen him yesterday".`,
  ],
  'l2-past-continuous-perfect': [
    `Longer background action + short interruption: "I *was working* when she *called*."`,
    `Of two past actions, the earlier one takes past perfect: "The train *had left* when we *arrived*."`,
    `Signal words: *while* (past continuous); *before, after, by the time, already* (past perfect).`,
  ],
  'l2-future-continuous-perfect': [
    `In progress at a future moment → *will be + -ing*: "At 10 tomorrow I'*ll be travelling*."`,
    `Finished before a future moment → *will have + past participle*: "By Friday I'*ll have finished*."`,
    `*by* + a future time is a strong clue for the future perfect.`,
  ],
  'l2-since-for-by-until': [
    `*since* + a starting point (*since 2020*); *for* + a length of time (*for three years*).`,
    `*by* = not later than a deadline: "Submit it *by* Friday."`,
    `*until* = continuing up to that time: "I'll wait *until* 6."`,
  ],
  'l2-prep-movement': [
    `*across* = from one side to the other of a surface; *through* = in one side and out the other (*through the tunnel*).`,
    `*along* = following a line (*along the road*); *past* = going by something (*walk past the bank*).`,
    `*over* = above and to the other side: *jump over the wall*.`,
  ],
  'l2-prep-collocations': [
    `These pairs are fixed — learn them together: *good at*, *interested in*, *depend on*.`,
    `Common traps: *discuss* (no *about*), *married to* (not *with*), *afraid of* (not *from*).`,
    `After a preposition, use the *-ing* form: "interested *in learning*".`,
  ],
  'l2-compound-sentences': [
    `Two complete sentences + a FANBOYS word → put a comma before the joining word.`,
    `A semicolon joins two closely related sentences without a conjunction: "I was tired; I went to bed."`,
    `Never join two sentences with only a comma — that is a comma splice.`,
  ],
  'l2-complex-sentences': [
    `Dependent clause first → add a comma: "*When* the meeting ends, call me."`,
    `Main clause first → usually no comma: "Call me *when* the meeting ends."`,
    `*who* for people, *which* for things: "The manager *who* hired me…"`,
  ],
  'l2-question-tags': [
    `Positive sentence → negative tag, negative sentence → positive tag: "You're coming, *aren't you*?"`,
    `Repeat the helping verb; if there is none, use *do / does / did*: "She works here, *doesn't she*?"`,
    `Special cases: "I am late, *aren't I*?", "Let's start, *shall we*?"`,
  ],
  'l2-modals': [
    `Permission and requests: *can, could, may* — *could* and *may* sound more polite.`,
    `Possibility: *may, might, could* — "It *might* rain."`,
    `*don't have to* = not necessary; *mustn't* = not allowed.`,
  ],
  'l2-sva-tricky': [
    `*each, every, everyone, nobody* take a singular verb: "Everyone *is* here."`,
    `With *either…or / neither…nor*, the verb agrees with the nearer subject.`,
    `*One of the* + plural noun takes a singular verb: "One of the students *is* absent."`,
  ],
  'l2-passive-basics': [
    `Passive = *be* + past participle: *is written*, *was written*, *will be written*.`,
    `The object becomes the subject: "Ravi wrote the report" → "The report *was written* by Ravi."`,
    `Use the passive when the doer is unknown or unimportant: "My phone *was stolen*."`,
  ],
  'l2-conditionals-0-1': [
    `Zero conditional (always true): *if* + present, present — "If you heat ice, it *melts*."`,
    `First conditional (real future): *if* + present, *will* + base — "If it rains, I'*ll stay* home."`,
    `Never put *will* in the if-clause: "If it *rains*", not "If it will rain".`,
  ],

  /* ── Level 3 ── */
  'l3-gerunds-infinitives': [
    `Some verbs take *-ing* (*enjoy, avoid, finish, suggest*); others take *to* + verb (*want, decide, plan, hope*).`,
    `*stop, remember, forget, try* change meaning: "stop *smoking*" (quit) vs "stop *to smoke*" (pause in order to).`,
    `After a preposition, always *-ing*: "I look forward *to meeting* you."`,
  ],
  'l3-participle-adjectives': [
    `*-ed* describes how a person feels: "I am *bored*."`,
    `*-ing* describes what causes the feeling: "The lecture is *boring*."`,
    `Ask: is it the feeling (*-ed*) or the thing causing it (*-ing*)?`,
  ],
  'l3-relative-pronouns': [
    `*who* for people, *which* for things, *that* for both in defining clauses.`,
    `*whom* is the object ("the person *whom* I met"); *whose* shows possession ("the student *whose* laptop broke").`,
    `Extra information between commas uses *who / which*, never *that*.`,
  ],
  'l3-generic-articles': [
    `Three ways to talk about a whole class: "*The* tiger is…", "*A* tiger is…", "*Tigers* are…"`,
    `Abstract nouns in general take no article: "*Honesty* matters."`,
    `Made specific, they take *the*: "*The* honesty of the report impressed us."`,
  ],
  'l3-article-errors': [
    `Abbreviations follow sound: *an MBA*, *an HR manager*, *a UN report*.`,
    `Learn fixed phrases whole: *in the morning*, *on the other hand*, *at the end of*.`,
    `Résumé bullets start with an action verb and drop *I*: "*Led* a team of five."`,
  ],
  'l3-perfect-continuous': [
    `*have / has been + -ing* = started in the past and still going: "I *have been working* here for two years."`,
    `*had been + -ing* = continued up to a past moment: "She *had been waiting* for an hour when he arrived."`,
    `*for* and *since* with an ongoing action point to a perfect continuous tense.`,
  ],
  'l3-twelve-tenses': [
    `Time (past / present / future) × form (simple / continuous / perfect / perfect continuous) = 12 tenses.`,
    `Continuous always uses *be + -ing*; perfect always uses *have + past participle*.`,
    `Perfect continuous combines both: *have been + -ing*.`,
  ],
  'l3-sequence-of-tenses': [
    `Past main verb → the clause usually shifts to the past: "He said he *was* busy."`,
    `Universal truths stay present: "She said the earth *revolves* around the sun."`,
    `Keep one time frame — change tense only when the time really changes.`,
  ],
  'l3-dependent-prepositions': [
    `Noun + preposition: *responsible for*, *experience in*, *demand for*.`,
    `Verb + preposition: *apply for*, *comply with*, *account for*.`,
    `Adjective + preposition: *aware of*, *familiar with*, *capable of*.`,
  ],
  'l3-phrasal-verbs': [
    `Verb + particle = a new meaning: *set up* (arrange), *follow up* (check later), *carry out* (do).`,
    `With separable verbs, a pronoun goes in the middle: "*set it up*", not "set up it".`,
    `In formal writing, a one-word verb is often better: *postpone* instead of *put off*.`,
  ],
  'l3-indirect-questions': [
    `After *Can you tell me… / I wonder…*, use statement order: "Can you tell me where *the office is*?"`,
    `No *do / does / did*: "Do you know when *it starts*?"`,
    `Yes/no questions use *if* or *whether*: "I'd like to know *if* you are free."`,
  ],
  'l3-parallelism': [
    `List items must share one form: "*reading, writing and speaking*", not "reading, writing and to speak".`,
    `Two complete sentences need a full stop, a semicolon, or a comma + conjunction.`,
    `Fix a run-on by splitting it, adding a semicolon, or joining with *and / but / so*.`,
  ],
  'l3-inversion': [
    `After a negative adverb at the start (*Never, Rarely, Seldom*), use question order: "*Never have I* seen…"`,
    `"*Not only did she* finish, *but* she *also* helped."`,
    `Inversion is formal — use it for emphasis in writing and speeches.`,
  ],
  'l3-passive-all': [
    `Continuous passive: *being* + past participle — "The road *is being repaired*."`,
    `Perfect passive: *been* + past participle — "The files *have been sent*."`,
    `Modal passive: modal + *be* + past participle — "It *must be done* today."`,
  ],
  'l3-reported-speech': [
    `Move the tense one step back: *is → was*, *will → would*, *has done → had done*.`,
    `Change pronouns and time words: *I → he / she*, *today → that day*, *tomorrow → the next day*.`,
    `Questions become statements (*asked if…*); commands use *told / asked* + *to* + verb.`,
  ],
  'l3-conditionals-2-3': [
    `Second (unreal present): *if* + past, *would* + base — "If I *had* time, I *would help*."`,
    `Third (unreal past): *if* + *had* + past participle, *would have* + past participle.`,
    `Mixed: past condition, present result — "If I *had studied*, I *would be* an engineer now."`,
  ],
  'l3-advanced-modals': [
    `Past deduction: *must have* (sure yes), *can't have* (sure no), *might have* (maybe).`,
    `Regret or criticism: *should have* + past participle — "I *should have* checked."`,
    `Missed possibility: *could have* + past participle — "You *could have* asked me."`,
  ],
}
