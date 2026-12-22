// Passages for the typing test's Quote mode, all from books long out of copyright.
// Cut by a script from Project Gutenberg texts (the copies packaged in janeaustenr, stdlib's
// moby-dick dataset and the Canterbury corpus) rather than typed from memory. Curly quotes are
// straight and long dashes are " - ", so every character is on the keyboard; verse runs on.

const from = (work, by, texts) => texts.map((text) => ({ text, work, by }));

export const QUOTES = [
  ...from('Pride and Prejudice', 'Jane Austen', [
    'My good opinion once lost, is lost forever.',
    'Think only of the past as its remembrance gives you pleasure.',
    'The distance is nothing when one has a motive; only three miles.',
    'For what do we live, but to make sport for our neighbours, and laugh at them in our turn?',
    "A lady's imagination is very rapid; it jumps from admiration to love, from love to matrimony, in a moment.",
    'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.',
    'There is a stubbornness about me that never can bear to be frightened at the will of others. My courage always rises at every attempt to intimidate me.',
    'I cannot fix on the hour, or the spot, or the look, or the words, which laid the foundation. It is too long ago. I was in the middle before I knew that I had begun.',
    'I declare after all there is no enjoyment like reading! How much sooner one tires of anything than of a book! When I have a house of my own, I shall be miserable if I have not an excellent library.',
    'Vanity and pride are different things, though the words are often used synonymously. A person may be proud without being vain. Pride relates more to our opinion of ourselves, vanity to what we would have others think of us.',
    'However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.',
    'There are few people whom I really love, and still fewer of whom I think well. The more I see of the world, the more am I dissatisfied with it; and every day confirms my belief of the inconsistency of all human characters, and of the little dependence that can be placed on the appearance of merit or sense.',
  ]),
  ...from('Persuasion', 'Jane Austen', [
    'She had been forced into prudence in her youth, she learned romance as she grew older: the natural sequel of an unnatural beginning.',
    'Men have had every advantage of us in telling their own story. Education has been theirs in so much higher a degree; the pen has been in their hands.',
    'My idea of good company, Mr Elliot, is the company of clever, well-informed people, who have a great deal of conversation; that is what I call good company.',
    'I can listen no longer in silence. I must speak to you by such means as are within my reach. You pierce my soul. I am half agony, half hope. Tell me not that I am too late, that such precious feelings are gone for ever. I offer myself to you again with a heart even more your own than when you almost broke it, eight years and a half ago.',
  ]),
  ...from('Northanger Abbey', 'Jane Austen', [
    'If adventures will not befall a young lady in her own village, she must seek them abroad.',
    'The person, be it gentleman or lady, who has not pleasure in a good novel, must be intolerably stupid.',
    'There is nothing I would not do for those who are really my friends. I have no notion of loving people by halves; it is not my nature.',
    'No one who had ever seen Catherine Morland in her infancy would have supposed her born to be an heroine. Her situation in life, the character of her father and mother, her own person and disposition, were all equally against her.',
    '"It is only a novel!" replies the young lady, while she lays down her book with affected indifference, or momentary shame. "It is only Cecilia, or Camilla, or Belinda"; or, in short, only some work in which the greatest powers of the mind are displayed, in which the most thorough knowledge of human nature, the happiest delineation of its varieties, the liveliest effusions of wit and humour, are conveyed to the world in the best-chosen language.',
  ]),
  ...from('Emma', 'Jane Austen', [
    'Better be without sense, than misapply it as you do.',
    'If I loved you less, I might be able to talk about it more.',
    'One half of the world cannot understand the pleasures of the other.',
    'There are people, who the more you do for them, the less they will do for themselves.',
    'Silly things do cease to be silly if they are done by sensible people in an impudent way.',
    'Seldom, very seldom, does complete truth belong to any human disclosure; seldom can it happen that something is not a little disguised, or a little mistaken.',
    'Emma Woodhouse, handsome, clever, and rich, with a comfortable home and happy disposition, seemed to unite some of the best blessings of existence; and had lived nearly twenty-one years in the world with very little to distress or vex her.',
  ]),
  ...from('Mansfield Park', 'Jane Austen', [
    'How wonderful, how very wonderful the operations of time, and the changes of the human mind!',
    'We have all a better guide in ourselves, if we would attend to it, than any other person can be.',
    'There will be little rubs and disappointments everywhere, and we are all apt to expect too much; but then, if one scheme of happiness fails, human nature turns to another; if the first calculation is wrong, we make a second better: we find comfort somewhere.',
    'When I look out on such a night as this, I feel as if there could be neither wickedness nor sorrow in the world; and there certainly would be less of both if the sublimity of Nature were more attended to, and people were carried more out of themselves by contemplating such a scene.',
    'If any one faculty of our nature may be called more wonderful than the rest, I do think it is memory. There seems something more speakingly incomprehensible in the powers, the failures, the inequalities of memory, than in any other of our intelligences. The memory is sometimes so retentive, so serviceable, so obedient; at others, so bewildered and so weak; and at others again, so tyrannic, so beyond control! We are, to be sure, a miracle every way; but our powers of recollecting and of forgetting do seem peculiarly past finding out.',
  ]),
  ...from('Moby-Dick', 'Herman Melville', [
    'I try all things; I achieve what I can.',
    'A whale-ship was my Yale College and my Harvard.',
    'It is not down in any map; true places never are.',
    'Yes, as every one knows, meditation and water are wedded for ever.',
    "I know not all that may be coming, but be it what it will, I'll go to it laughing.",
    'And there is a Catskill eagle in some souls that can alike dive down into the blackest gorges, and soar out of them again and become invisible in the sunny spaces.',
    'Consider the subtleness of the sea; how its most dreaded creatures glide under water, unapparent for the most part, and treacherously hidden beneath the loveliest tints of azure.',
    'Now small fowls flew screaming over the yet yawning gulf; a sullen white surf beat against its steep sides; then all collapsed, and the great shroud of the sea rolled on as it rolled five thousand years ago.',
    "There are certain queer times and occasions in this strange mixed affair we call life when a man takes this whole universe for a vast practical joke, though the wit thereof he but dimly discerns, and more than suspects that the joke is at nobody's expense but his own.",
    'Now, when I say that I am in the habit of going to sea whenever I begin to grow hazy about the eyes, and begin to be over conscious of my lungs, I do not mean to have it inferred that I ever go to sea as a passenger. For to go as a passenger you must needs have a purse, and a purse is but a rag unless you have something in it.',
    'There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs - commerce surrounds it with her surf. Right and left, the streets take you waterward. Its extreme downtown is the battery, where that noble mole is washed by waves, and cooled by breezes, which a few hours previous were out of sight of land.',
    'We felt very nice and snug, the more so since it was so chilly out of doors; indeed out of bed-clothes too, seeing that there was no fire in the room. The more so, I say, because truly to enjoy bodily warmth, some small part of you must be cold, for there is no quality in this world that is not what it is merely by contrast. Nothing exists in itself.',
    "Call me Ishmael. Some years ago - never mind how long precisely - having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world. It is a way I have of driving off the spleen and regulating the circulation. Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet; and especially whenever my hypos get such an upper hand of me, that it requires a strong moral principle to prevent me from deliberately stepping into the street, and methodically knocking people's hats off - then, I account it high time to get to sea as soon as I can.",
  ]),
  ...from("Alice's Adventures in Wonderland", 'Lewis Carroll', [
    "'Begin at the beginning,' the King said gravely, 'and go on till you come to the end: then stop.'",
    'So many out-of-the-way things had happened lately, that Alice had begun to think that very few things indeed were really impossible.',
    "'If everybody minded their own business,' the Duchess said in a hoarse growl, 'the world would go round a deal faster than it does.'",
    "'Would you tell me, please, which way I ought to go from here?' 'That depends a good deal on where you want to get to,' said the Cat.",
    "'I could tell you my adventures - beginning from this morning,' said Alice a little timidly: 'but it's no use going back to yesterday, because I was a different person then.'",
    "'Have you guessed the riddle yet?' the Hatter said, turning to Alice again. 'No, I give it up,' Alice replied: 'what's the answer?' 'I haven't the slightest idea,' said the Hatter.",
    "'Take some more tea,' the March Hare said to Alice, very earnestly. 'I've had nothing yet,' Alice replied in an offended tone, 'so I can't take more.' 'You mean you can't take LESS,' said the Hatter: 'it's very easy to take MORE than nothing.'",
    "'But I don't want to go among mad people,' Alice remarked. 'Oh, you can't help that,' said the Cat: 'we're all mad here. I'm mad. You're mad.' 'How do you know I'm mad?' said Alice. 'You must be,' said the Cat, 'or you wouldn't have come here.'",
    'The rabbit-hole went straight on like a tunnel for some way, and then dipped suddenly down, so suddenly that Alice had not a moment to think about stopping herself before she found herself falling down a very deep well. Either the well was very deep, or she fell very slowly, for she had plenty of time as she went down to look about her and to wonder what was going to happen next.',
    "Down, down, down. There was nothing else to do, so Alice soon began talking again. 'Dinah'll miss me very much to-night, I should think!' (Dinah was the cat.) 'I hope they'll remember her saucer of milk at tea-time. Dinah my dear! I wish you were down here with me! There are no mice in the air, I'm afraid, but you might catch a bat, and that's very like a mouse, you know. But do cats eat bats, I wonder?'",
    "Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it, 'and what is the use of a book,' thought Alice 'without pictures or conversation?' So she was considering in her own mind (as well as she could, for the hot day made her feel very sleepy and stupid), whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her.",
  ]),
  ...from('As You Like It', 'William Shakespeare', [
    'Can one desire too much of a good thing?',
    'The fool doth think he is wise, but the wise man knows himself to be a fool.',
    'I had rather have a fool to make me merry than experience to make me sad; and to travel for it too!',
    "Time travels in divers paces with divers persons. I'll tell you who Time ambles withal, who Time trots withal, who Time gallops withal and who he stands still withal.",
    'Sweet are the uses of adversity, Which, like the toad, ugly and venomous, Wears yet a precious jewel in his head; And this our life exempt from public haunt Finds tongues in trees, books in the running brooks, Sermons in stones and good in every thing.',
    "Blow, blow, thou winter wind. Thou art not so unkind As man's ingratitude; Thy tooth is not so keen, Because thou art not seen, Although thy breath be rude. Heigh-ho! sing, heigh-ho! unto the green holly: Most friendship is feigning, most loving mere folly: Then, heigh-ho, the holly! This life is most jolly.",
    "All the world's a stage, And all the men and women merely players: They have their exits and their entrances; And one man in his time plays many parts, His acts being seven ages. At first the infant, Mewling and puking in the nurse's arms. And then the whining school-boy, with his satchel And shining morning face, creeping like snail Unwillingly to school. And then the lover, Sighing like furnace, with a woeful ballad Made to his mistress' eyebrow. Then a soldier, Full of strange oaths and bearded like the pard, Jealous in honour, sudden and quick in quarrel, Seeking the bubble reputation Even in the cannon's mouth.",
  ]),
  ...from('Paradise Lost', 'John Milton', [
    'Long is the way And hard, that out of Hell leads up to light.',
    'The mind is its own place, and in itself Can make a Heaven of Hell, a Hell of Heaven.',
    'The world was all before them, where to choose Their place of rest, and Providence their guide: They, hand in hand, with wandering steps and slow, Through Eden took their solitary way.',
    'Sweet is the breath of Morn, her rising sweet, With charm of earliest birds: pleasant the sun, When first on this delightful land he spreads His orient beams, on herb, tree, fruit, and flower, Glistering with dew; fragrant the fertile earth After soft showers; and sweet the coming on Of grateful Evening mild; then silent Night, With this her solemn bird, and this fair moon, And these the gems of Heaven, her starry train.',
    "Now came still Evening on, and Twilight gray Had in her sober livery all things clad; Silence accompanied; for beast and bird, They to their grassy couch, these to their nests Were slunk, all but the wakeful nightingale; She all night long her amorous descant sung; Silence was pleased: Now glowed the firmament With living sapphires: Hesperus, that led The starry host, rode brightest, till the moon, Rising in clouded majesty, at length Apparent queen unveiled her peerless light, And o'er the dark her silver mantle threw.",
  ]),
];

/** Lengths in characters, so a quote's size says roughly how long it takes. */
export const QUOTE_SIZES = {
  short: ['Short', 0, 120],
  medium: ['Medium', 121, 300],
  long: ['Long', 301, 900],
};
