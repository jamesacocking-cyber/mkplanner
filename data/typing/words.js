// Word lists for the typing test (typing.html). Australian spelling.
//
// COMMON and EVERYDAY are hand-made. WIDE is the most frequent level (10) of SCOWL, Kevin
// Atkinson's Spell Checker Oriented Word Lists, English plus Australian, without abbreviations
// and a few words nobody wants in a typing test; its licence is in SCOWL-LICENSE.txt.

const list = (text) => text.trim().split(/\s+/);

/** The 200 words that turn up most in everyday English. */
export const COMMON = list(`
the of and a to in is you that it he was for on are as with his they I at be this have from or one had by word
but not what all were we when your can said there use an each which she do how their if will up other about out
many then them these so some her would make like him into time has look two more write go see number no way
could people my than first water been call who oil its now find long down day did get come made may part over
new sound take only little work know place year live me back give most very after thing our just name good
sentence man think say great where help through much before line right too mean old any same tell boy follow
came want show also around form three small set put end does another well large must big even such because turn
here why ask went men read need land different home us move try kind hand picture again change off play spell
air away animal house point page letter mother answer found study still learn should world every
`);

/** Everyday words that aren't in COMMON. */
const MORE = list(`
able above accept across act action actually add address adult afraid afternoon age ago agree ahead aim allow
almost alone along already always amazing among amount angry anyone anything apart apple area arm army arrive
art article asleep attack attention aunt autumn average awake aware baby bad bag bake ball banana band bank bar
base basket bath beach bear beat beautiful become bed bee beer begin behind believe bell belong below bench bend
beside best better between beyond bicycle bill bird birth birthday bit bite black blanket block blood blow blue
board boat body boil bone book boot border bored born borrow boss both bother bottle bottom bowl box brain
branch brave bread break breakfast breath breathe brick bridge bright bring broken brother brown brush build
burn bus bush business busy butter button buy cake calm camera camp candle capital captain car card care careful
carry case castle cat catch cause ceiling centre century certain chain chair chance chapter character charge
cheap check cheese cherry chicken chief child children chocolate choice choose church circle city claim class
clean clear clever climb clock close cloth clothes cloud club coast coat coffee coin cold collect college colour
comfort common company compare complete computer concert condition consider contain continue control
conversation cook cool copy corner correct cost cotton cough count country couple courage course cousin cover
cow crazy cream create cross crowd cry cup cupboard curious current curtain curve customer cut cycle daily
damage dance danger dark date daughter dead deal dear decide deep deer degree delicious deliver depend describe
desert design desk detail develop dinner direction dirty discover discuss dish distance divide doctor dog dollar
door double doubt draw drawer dream dress drink drive drop dry duck during dust duty ear early earn earth easily
east easy eat edge education effect effort egg eight either electric elephant else empty energy engine enjoy
enough enter entire envelope equal escape especially evening event ever everyone everything exact example
excellent except excited exercise expect expensive experience explain extra eye face fact fail fair fall family
famous far farm fast father favourite fear feed feel feet fence festival few field fight figure fill film final
finger finish fire fish fit five fix flag flat flight floor flour flower fly fold food foot football force
foreign forest forget forgive fork forward four fox free freedom freeze fresh friend friendly front frozen fruit
full fun funny furniture future game garage garden gate gather general gentle ghost giant gift girl glad glass
glove goal goat gold grandfather grandmother grape grass gravity green grey ground group grow guess guest guide
guitar gym habit hair half hall hammer handle hang happen happy hard hat hate head health hear heart heat heavy
height hello hero hide high hill history hit hobby hold hole holiday honest honey hope horse hospital hot hotel
hour however huge human hundred hungry hurry hurt husband ice idea imagine important impossible include increase
indeed information inside instead interest invite iron island itself jacket jam job join joke journey joy judge
juice jump keep kettle key keyboard kick king kitchen kite knee knife knock lady lake lamp language last late
laugh law lazy lead leader leaf least leather leave left leg lemon lend less lesson level library lid lie life
lift light likely lion lip list listen lock lonely lorry lose lost lot loud love lovely low lucky lunch machine
magazine magic mail main manage manner map mark market married match material matter maybe meal measure meat
medicine meet member memory mention message metal method middle midnight might mile milk million mind mine
minute mirror miss mistake mix model modern moment money monkey month mood moon morning mountain mouse mouth
movie mud museum music myself mystery nail narrow nation nature near nearly neat neck needle neighbour neither
nephew nerve nest net never news next nice night nine nobody noise none noon normal north nose note nothing
notice novel nurse object obvious ocean offer office often once onion open opinion opposite orange order
ordinary original outside oven owner pack paint pair pan paper parcel parent park party pass past path patient
pattern pause pay peace pear pen pencil pepper perfect perhaps period person phone photograph piano pick picnic
piece pig pillow pilot pink pipe plain plan plane planet plant plate platform please pleasure plenty pocket poem
polite pond pool poor popular position possible post pot potato pound pour power practice prefer prepare present
president press pretty price prince print private prize probably problem produce promise protect proud public
pull pupil purple purpose push puzzle quality quarter queen question quick quickly quiet quite rabbit race radio
rain rainbow raise reach ready real really reason receive recipe record red remember remind remove repair repeat
reply report rescue rest restaurant result return rice rich ride ring rise river road rock roof room root rope
rose rough round row rubber rule run sad safe sail salad salt sand sandwich sauce save scale scarf school
science scissors score screen sea search season seat second secret seed seem sell send serious serve seven
several shade shadow shake shape share sharp sheep sheet shelf shell shine ship shirt shoe shoot shop shore
short shoulder shout shower shut shy sick side sign silent silk silver similar simple since sing single sister
sit six size skill skin sky sleep slice slide slip slow smart smell smile smoke smooth snake snow soap social
sock soft soldier solid solve somebody someone something sometimes son song soon sorry soul soup south space
speak special speed spend spider spoon sport spread spring square stage stairs stamp stand star start station
stay steal steam steel step stick stomach stone stop store storm story straight strange stream street strong
student stuff stupid sudden suddenly sugar suggest suit summer sun support suppose sure surface surprise sweet
swim switch system table tail talk tall taste taxi tea teach teacher team tear telephone temple ten tennis tent
terrible test thank theatre themselves thick thief thin third thirsty thought thousand thread throat throw thumb
thunder ticket tidy tie tiger tight till tin tiny tired title toast today toe together tomato tomorrow tongue
tonight tool tooth top topic total touch towards towel tower town toy track traffic train travel treat tree trip
trouble trousers truck true trust truth tune twelve twenty twice type ugly umbrella uncle under understand
uniform university until upon upset useful usual usually valley value van vegetable village visit voice wait
wake walk wall wallet war warm wash waste watch wave weak wear weather wedding week weekend weight welcome west
wet wheel while whistle white whole wide wife wild win wind window wine wing winter wire wise wish without wolf
woman women wonder wonderful wood wool worker worry worse worst worth wrap wrist wrong yard yellow yesterday yet
young yourself zero zoo
`);
export const EVERYDAY = [...COMMON, ...MORE];

/** A wider, harder vocabulary with longer words. */
export const WIDE = list(`
abilities ability able about above absence absolute absolutely abuse academic accept acceptable accepted
accepting accepts access accessible accident accidental accidentally accord according accordingly account
accounts accuracy accurate achieve achieved achieves achieving acquire acquired acquires acquiring across act
acted acting action actions active activities activity acts actual actually add added adding addition additional
address addressed addresses addressing adds adequate adjust admit admits admitted admittedly admitting adopt
adopted adopting adopts advance advanced advances advancing advantage advantages advertise advertised advertises
advertising advice advise advised advises advising affair affairs affect affected affecting affects afford
afraid after afternoon afterwards again against age agency ages ago agree agreed agreeing agreement agrees ahead
aid aim aimed aiming aims air alarm album algorithm algorithms alias alive all allow allowed allowing allows
almost alone along already also alter altered altering alternate alternative alternatives alters although
altogether always am ambiguous among amongst amount amounts amuse amused amuses amusing an analogue analysis
ancient and angle angry animal announce announcement annoy annoyed annoying annoys annual anonymous another
answer answered answering answers any anybody anyone anyplace anything anyway anywhere apart apologies apologise
apology apparent apparently appeal appear appearance appeared appearing appears apple application applications
applied applies apply applying appreciate appreciated appreciates appreciating approach appropriate approval
approve approved approves approving arbitrary are area areas argue argued argues arguing argument arguments
arise arises arithmetic arm army around arrange arranged arrangement arrangements arranges arranging arrive
arrived arrives arriving art article articles artificial artist as aside ask asked asking asks asleep aspect
aspects assembler assembly assistant associate associated associates associating association assume assumed
assumes assuming assumption assure assured assures assuring at ate atmosphere attach attached attaching attack
attempt attempted attempting attempts attend attended attending attends attention attitude attract attractive
audience author authorities authority authors automatic automobile autumn available average avoid avoided
avoiding avoids awake award aware away awful awkward back backed background backing backs backwards bad badly
balance ball ban band bank bar bars base based bases basic basically basing basis battery be bear bearing bears
beautiful became because become becomes becoming bed been before beforehand began begin beginning begins begun
behalf behave behaviour behind being believe believed believes believing belong belongs below benefit benefits
besides best bet bets better betting between beyond bid bidding bids big bigger biggest bill binary bind binding
binds biology bit bite bites biting bits bitten black blame blank block blow blue board boards boat bodies body
book books boot bore borne borrow borrowed borrowing borrows both bother bothered bothering bothers bottle
bottom bought bound box boxes boy bracket brackets branch branches brand breach break breaking breaks bridge
brief briefly bright bring bringing brings broadcast broadcasting broadcasts broke broken brother brought brown
bucket budget buffer bug bugs build building buildings builds built bulk bulletin buried buries bury burying bus
business busy but button buy buying buys by byte bytes calculate calculation calculations call called calling
calls came campaign can candidate cannot capable capacity capital captain car card cardboard cards care careful
carefully cares carried carries carry carrying case cases cat catalogue catch catches catching categories
category caught cause caused causes causing cease cell cent central centre century certain certainly chain chair
chairman chance chances change changed changes changing channel channels chaos chapter char character characters
charge charged charges charging cheap cheaper cheapest check checked checking checks chemical cheque cheques
child children chip chips choice choose chooses choosing chose chosen church circle circuit circulation
circumstance citizen city claim claimed claiming claims clarify class classes clean clear cleared clearer
clearest clearing clearly clears clever clock close closed closely closer closes closest closing club clue code
coded codes coding coffee cold collapse collect collected collecting collection collects college colleges colour
colours column combination combinations combine combined combines combining come comes coming command commands
comment commented commenting comments commercial commission commitment committee common commonly communicate
community company comparable compare compared compares comparing comparison compatible competition compiler
complain complained complaining complains complaint complaints complete completed completely completes
completing complex complexity complicate complicated complicates complicating component components compose
composed composes composing composition compromise compulsory compute computed computer computers computes
computing concept concern concerned concerning concerns conclusion concrete condition conditions conference
confident confirm confirmed confirming confirms confuse confused confuses confusing confusion connect connected
connecting connection connections connects consequence consequences consequently consider considerable
considerably considered considering considers consist consistency consistent consists constant constraint
constraints construct consumption contact contain contained containing contains content contents context
continually continuation continue continued continues continuing continuous continuously contract contrary
contrast contribute contribution control controlled controlling controls convenient convention conventional
conventions conversation convert convince convinced convinces convincing cope copied copies copy copying core
corner corners correct corrected correcting correction correctly corrects corrupt corrupted corrupting corrupts
cost costing costs could council count counted counter counting country counts county couple course courses
court cover covered covering covers crash crashed crashes crashing crazy create created creates creating
creation creature credit crisis crisp crisps critical criticism cross cry culture cup cure curious current
currently cursor customer cut cuts cutting cycle cycles daily damage damaged damages damaging danger dangerous
dare dark data database date dated dates dating day days dead deal dealing deals dealt dear death debate decade
decent decide decided decides deciding decision decisions declare declared declares declaring decrease dedicate
dedicated dedicates dedicating deduce deem deemed deeming deems deep deeply default defence define defined
defines defining definite definitely definition definitions definitive degree degrees delay delete deleted
deletes deleting deliberate deliberately deliver delivered delivering delivers delivery demand demands
democratic demonstrate department depend depended depending depends depth derive derived derives deriving
describe described describes describing description descriptions design designed designing designs desirable
desire desired desires desiring desk desperate despite destroy destroyed destroying destroys detail detailed
detailing details detect detected detecting detects determine determined determines determining develop
developed developing development develops device devices devote devoted devotes devoting dictionary did die died
dies differ difference differences different differently difficult difficulties difficulty digit digital digits
dinner direct directed directing direction directions directly director directory directs dirty disadvantage
disagree disappear disappeared disappearing disappears disaster disc discipline discount discourage discouraged
discourages discouraging discover discovered discovering discovers discs discuss discussed discusses discussing
discussion discussions disk dislike display displayed displaying displays distance distant distinct distinction
distinctly distinguish distribute distributed distributes distributing distribution district disturb disturbed
disturbing disturbs divide divided divides dividing division do document documented documenting documents doe
does dog doing dollar domain done door doors double doubt doubtful down dozen dozens drastic draw drawing drawn
draws dream drew drink drive driven driver drivers drives driving drop dropped dropping drops drove dry dubious
due dumb dump during duty dying each earlier earliest early earth ease easier easiest easily east easy eat eaten
eating eats economic economy edge edit edited editing edition editor editors edits education educational effect
effective effectively effects efficient effort efforts eight either elect elected electing election electric
electronic electronics elects element elements elevator else elsewhere embarrass embarrassed embarrasses
embarrassing emergency emphasis employee empty enable enables encounter encountered encountering encounters
encourage encouraged encourages encouraging end ended ending ends enemy engineer engineered engineering
engineers enjoy enormous enough ensure ensured ensures ensuring enter entered entering enters entire entirely
entitle entitled entitles entitling entity entrance entries entry environment equal equally equipment equivalent
eraser error errors escape especially essential essentially establish established establishes establishing
estimate even evened evening evenings evens event events eventually ever every everybody everyone everything
everywhere evidence exact exactly examine examined examines examining example examples excellent except
exception exceptions excess excessive exchange exclude excluded excludes excluding exclusive excuse execute
executed executes executing exercise exist existed existence existing exists expand expanded expanding expands
expansion expect expected expecting expects expense expensive experience experienced experiences experiencing
experiment experimental experiments expert experts explain explained explaining explains explanation explicit
express expressed expresses expressing expression extend extended extending extends extension extensive extent
external extra extract extreme extremely eye eyes face facilities facility fact factor factors facts fail failed
failing fails failure fair fairly faith fall fallen falling falls false familiar family famous fan fancy far
farm farther farthest fashion fast faster fastest fatal fate father fault faults favour favourite fear feasible
feature features fed federal feed feedback feeding feeds feel feeling feels feet fell felt few fewer fewest
field fields fight figure figures file filed files filing fill filled filling fills film final finally financial
find finding finds fine finger fingers finish finished finishes finishing finite fire firm firmly first firstly
fiscal fish fishes fit fits fitted fitting five fix fixed fixes fixing flag flash flashed flashes flashing flat
flavour flew flexible flies flight float floated floating floats floor flow flown fly flying folk folks follow
followed following follows food foot for force forced forces forcing foreign forever forget forgets forgetting
forgot forgotten form formal format formed former forming forms forth forthcoming fortunately fortune forward
found four fourth fraction frame free freedom freely french frequent frequently fresh friend friendly friends
from front fry full fully fun function functions fund fundamental funds funny further furthest future gain
gained gaining gains game games gap garbage garden gas gasoline gather gave general generally generate generated
generates generating generation genuine get gets getting girl give given gives giving glad glass global go goes
going gone good goods got gotten government governor gradually graduate grand grands grant granted granting
grants graph graphic graphics grateful grave great greater greatest greatly green grew grey grind grinding
grinds ground grounds group groups grow growing grown grows growth guarantee guaranteed guaranteeing guarantees
guard guess guessed guesses guessing guide gun guy habit habits hack had hair half hall hand handed handing
handle handled handles handling hands handy hang hanging hangs happen happened happening happens happily happy
hard harder hardest hardly hardware harm harmful harmless has hat hate have having he head headed header heading
heads health healthy hear heard hearing hears heart heat heavily heavy held hell hello help helped helpful
helping helps hence her here hereby herself hid hidden hide hides hiding high higher highest highly hill him
himself hint hints his historical history hit hits hitting hold holding holds hole holes holiday holidays home
honest hope hoped hopefully hopes hoping horrible horse horses hospital host hot hotel hour hours house how
however huge human hundred hundreds hung hunt hurry husband ice idea ideal ideas identical identify identity if
ignore ignored ignores ignoring ill illegal image images imagination imagine immediate immediately impact
implement implemented implementing implements implication implications implied implies imply implying importance
important importantly impose imposed imposes imposing impossible impression improve improved improvement
improvements improves improving in inability inadequate inch inches incident incidentally incline inclined
inclines inclining include included includes including income incompatible incomplete inconsistent incorrect
increase increased increases increasing indeed independent index indicate indicates indication individual
individually individuals industrial industry inevitably inferior infinite influence info inform information
informed informing informs initial initially inner innocent input inputs insert inserted inserting inserts
inside insist insisted insisting insists install installed installing installs instance instant instantly
instead institution institutions instruction instructions insurance integer integers integral intelligence
intelligent intend intended intending intends intention interact interest interested interesting interests
interface internal interpret interpreted interpreting interprets interval intervals intervention into introduce
introduced introduces introducing introduction invalid invariably invent invented inventing invents investigate
invisible invitation invite invited invites inviting involve involved involves involving irrelevant irritate
irritated irritates irritating is isolate isolated isolates isolating issue issued issues issuing it item items
its itself job jobs join joined joining joins joint joke joy judge judgement jump jumps junk just justified
justifies justify justifying keen keep keeping keeps kept key keyboard keys kid kind kindly kinds king knew
knock knocked knocking knocks know knowing knowledge known knows label labelled labelling labels laboratory
labour lack lacked lacking lacks ladies lady lain land landed landing lands language languages large largely
larger largest last lasts late later latest latter law laws lay layout lazy lead leaded leader leading leads
leaf learn learned learning learns learnt least leave leaves leaving lecture lectures led left leg legal legally
legs lend length less lesser lesson lessons let lets letter letters letting level levels liable libraries
library lie lied lies life lifetime lift light lights like liked likely likes likewise liking limit limited
limiting limits line linear lines link linked linking links list listed listen listing lists literally
literature little live lived lives living load loaded loading loads loan local location locations lock locked
locking locks log logged logging logic logical logs long longer longest look looked looking looks loop loose
lorries lorry lose loses losing loss lost lot lots loudly love low lower lowest luck lucky lunch lying machine
machines mad made magic magnetic magnitude mail main mainly maintain maintained maintaining maintains major
majority make makes making man manage managed manager manages managing manipulation manner manual manuals many
map march mark marked market marking marks marriage marry mass massive master match matches material materials
mathematical mathematics matter matters maximum may maybe me mean meaning meaningful meaningless meanings means
meant measure measured measures measuring mechanic mechanics mechanism media medical medium mediums meet meeting
meetings meets member members membership memory men mention mentioned mentioning mentions mere merely merit
merits mess message messages messy met metal method methods middle midnight might mile miles military million
millions mind minded minding minds mine minimal minimum minor minority minute minutes mislead misleading
misleads misled miss missed misses missing mistake mistaken mistakes mistaking mistook misuse mix mixed mixes
mixing mod mode model models modern modified modifies modify modifying moment money monitor month months moral
more morning mornings most mostly mother motion mouth move moved movement movements moves movie moving much
multiple music must my myself mysterious naive name named namely names naming nation national natural naturally
nature near nearby nearer nearest nearly necessarily necessary necessity neck need needed needing needs negative
neither nervous net network networks never nevertheless new news next nice nicer nicest night nine no nobody
noise noisy none nonsense nor normal normally north not note noted notes nothing notice noticed notices noticing
notify noting novel now nowadays nowhere numb number numbers numerical numerous obey object objected objecting
objection objections objects obscure observation observe observed observes observing obtain obtained obtaining
obtains obvious obviously occasion occasional occasionally occasions occupied occupies occupy occupying occur
occurred occurring occurs odd odds of off offer offered offering offers office officer offices official often oh
oil old older oldest omit omits omitted omitting on once one ones only onto open opened opening opens operate
operated operates operating operation operations operator operators opinion opinions opportunity oppose opposed
opposes opposing opposite opposition option optional options or order ordered ordering orders ordinary
organisation organise organised organises organising origin original originally other others otherwise ought our
ours ourselves out outer output outside over overall owe owed owes owing own owner owners pack package packages
packet page pages paid pain painful pair pairs paper papers paragraph parallel parent park part partial
partially particular particularly parties partly parts party pass passed passes passing past patch path patient
pattern patterns pause pay paying pays peace peak peculiar pen people per perfect perfectly perform performance
performed performing performs perhaps period permanent permanently permission permit permits permitted
permitting person personal personally persons persuade persuaded persuades persuading petrol phase phenomenon
philosophy phone phrase phrases physical pick picked picking picks picture pictures piece pieces pile pint pipe
place placed places placing plain plan plane planet planned planning plans plant plastic play played playing
plays plea pleasant please pleased pleases pleasing plenty plot plots plug plus pocket poem poet point pointed
pointing pointless points police policies policy political poll pool poor pop popular population port position
positions positive possibility possible possibly post posted posting posts potential potentially pound pounds
power powerful powers practical practically practice practise precise precisely prefer preferable preferably
preference preferred preferring prefers preparation prepare prepared prepares preparing presence present
presented presenting presents preserve president press pressed presses pressing pressure presumably presume
pretty prevent prevented preventing prevents previous previously price prices primary prime primitive principle
principles print printed printer printers printing printout prints prior private probably problem problems
procedure process processed processes processing processor processors produce produced produces producing
product production products professional program programmed programmer programmers programming programs progress
project projects promise promised promises promising prompt promptly prone proof proper properly properties
property proportion proposal propose proposed proposes proposing prospect protect protected protecting
protection protects protest prove proved proves provide provided provides providing proving public publication
publicity publicly publish published publishes publishing pull pulled pulling pulls punctuation puncture
purchase pure purely purpose purposes push pushed pushes pushing put puts qualified qualifies qualify qualifying
quality quantities quantity quarter question questions queue quick quicker quickest quickly quiet quietly quit
quite quits quitting quote quoted quotes quoting race radio rain raise raised raises raising ran random randomly
range rapid rapidly rare rarely rate rates rather raw reach reached reaches reaching react reaction read
readable reader readers readily reading reads ready real realise realised realises realising reality really
reason reasonable reasonably reasons recall receive received receives receiving recent recently reception
recognise recognised recognises recognising recognition recommend recommended recommending recommends record
recorded recording records recover recovered recovering recovers red reduce reduced reduces reducing reduction
redundant refer reference references referred referring refers reflect reflected reflecting reflection reflects
refuse refused refuses refusing regard regarded regarding regardless regards region register registered
registering registers regret regular regularly regulation regulations reject rejected rejecting rejects relate
related relates relating relation relationship relative relatively release released releases releasing relevance
relevant reliable religion religious reluctant rely remain remained remaining remains remark remarks remember
remembered remembering remembers remind reminded reminding reminds remote remotely removal remove removed
removes removing repair repeat repeated repeatedly repeating repeats replace replaced replacement replaces
replacing replied replies reply replying report reported reporting reports represent represented representing
represents request requested requesting requests require required requirement requirements requires requiring
research reserve reserved reserves reserving resident resolution resort resource resources respect respectively
respects respond response responses responsible rest restart restore restored restores restoring restrict
restricted restricting restricts result resulted resulting results retain return returned returning returns
reveal revealed revealing reveals reverse review rewrite rid ridding ride ridiculous rids right rights ring rise
risk river road role roll room rooms root rough roughly round route routine row rubber rubbish rule rules rumour
run running runs rush sad sadly safe safely safer safest safety said saint sake sale sales same sample sat
satisfied satisfies satisfy satisfying save saved saves saving saw say saying says scale scan scene scheme
school schools science sciences scientific score scores scrap scratch screen screens script search searched
searches searching season second secondary secondly seconds secret secretary section sections secure security
see seeing seek seeking seeks seem seemed seeming seems seen sees select selected selecting selection selects
self sell selling sells seminar send sending sends senior sense sensible sensibly sensitive sent sentence
sentences separate separately sequence sequences serial series serious seriously serve served server serves
service services serving session sessions set sets setting settle settled settles settling seven several severe
severely shall shame shape share shared shares sharing sharp she sheet shelf shell shift ship shoot shop shopped
shopping shops short shortage shorter shortest shortly should show showed showing shown shows shut shuts
shutting side sides sight sign signal signals signed significance significant signing signs silly similar
similarly simple simpler simplest simply simultaneous since sincerely single sit site sites sits sitting
situation situations six size sizes skill skills sleep slight slightly slip slow slower slowest slowly small
smaller smallest smile smooth so social society soft software sold solely solid solution solutions solve solved
solves solving some somebody somehow someone someplace something sometime sometimes somewhat somewhere son soon
sooner soonest sophisticate sorry sort sorted sorting sorts sought sound sounded sounding sounds source sources
south southern space spaces spare speak speaker speakers speaking speaks special specially specific specifically
specified specifies specify specifying speech speed spell spelled spelling spells spelt spend spending spends
spent spirit spite split splits splitting spoke spoken spot spots spotted spotting spread spreading spreads
spring square stable staff stage stages stand standard standards standing stands start started starting starts
state stated statement statements states stating station stations statistic statistical statistics status stay
stayed staying stays steal step stick sticking sticks still stock stone stones stood stop stopped stopping stops
storage store stored stores storey storing story straight strange strategy stream street strength strict
strictly strike strikes striking string strings strong strongly struck structure structures stuck student
students studied studies study studying stuff stupid style subject subjects submit submits submitted submitting
subsequent subset substantial substitute subtle succeed success successful successfully such sudden suddenly
suffer suffered suffering suffers suffice sufficient sufficiently sugar suggest suggested suggesting suggestion
suggestions suggests suit suitable suitably suited suiting suits sum summary summer sun superior supervisor
supplied supplies supply supplying support supported supporting supports suppose supposed supposedly supposes
supposing sure surely surface surprise surprised surprises surprising survey survive survived survives surviving
suspect suspected suspecting suspects suspend suspended suspending suspends suspicion switch switched switches
switching symbol symbols syntax system systems table tables take taken takes taking talk talked talking talks
tank tanks tape tapes target task tasks taste taught tax tea teach teacher teaches teaching team technical
technique techniques technology tedious teeth telephone television tell telling tells temperature temporarily
temporary ten tend tendency tends term terminal terminals terms terribly test tested testing tests text than
thank thanks that the their them themselves then theoretical theory there thereby therefore these they thin
thing things think thinking thinks third this thoroughly those though thought thoughts thousand thousands threat
three threw through throughout throw throwing thrown throws thus ticket tickets tie tied ties tight till time
timed times timing tin title titles to today together token told tomorrow tonight too took tooth top topic
topics total totally touch touched touches touching toward towards town trace track tracks traditional traffic
train trained training trains transfer transferred transferring transfers translate translated translates
translating translation transport trap trapped trapping traps trash travel treat treated treating treatment
treats tree trees trial trick tried tries trip trivial trouble truck trucks true truly trunk trust trusted
trusting trusts truth try trying tune turn turned turning turns twelve twenty twice two tying type typed types
typical typing ugly ultimate ultimately unable unacceptable unaware uncertain unclear under underneath
understand understands understood unfortunate unhappy uniform unique unit unite units universal universities
university unknown unless unlike unlikely unlimited unnecessary unpleasant unreasonable unsuitable until unusual
unwanted up update updated updates updating upon upper upset upsets upsetting upwards us usage use used useful
useless user users uses using usual usually utility utterly vacation vacations vague vaguely valid validity
valuable value values van vans variable variables variation varied varies variety various vary varying vast
vastly vector version versions very via vice video view views virtually virtue visible vision visit vital voice
volume vote votes wait waited waiting waits walk walked walking walks wall walls want wanted wanting wants war
warm warn warned warning warns was wash waste wasted wastes wasting watch watched watches watching water way
ways we wear wearing wears weather week weekend weeks weight weird welcome welcomed welcomes welcoming well went
were west western what whatever whatsoever wheel wheels when whenever where whereas whereby wherever whether
which while whilst white who whoever whole whom whose why wide widely wider widespread widest wife wild will
willed willing wills win wind window windows wine winning wins winter wire wise wish wished wishes wishing with
withdraw within without woman women won wonder wondered wonderful wondering wonders wooden word worded wording
words wore work worked worker workers working works world worn worried worries worry worrying worse worst worth
worthwhile worthy would write writer writes writing written wrong wrote year years yellow yes yesterday yet you
young your yours yourself zero
`);

/** What this hub is about. */
export const KEYBOARD = list(`
keyboard keycap switch tactile linear clicky thock clack creamy marbly poppy stabiliser spring stem housing
slider leaf bump travel actuation bottom force gram lube grease film foam gasket plate brass aluminium
polycarbonate copper steel carbon weight case bezel mount solder hotswap socket firmware layer macro remap
layout split numpad spacebar modifier legend doubleshot sublegend alphas novelties accent profile sculpted
uniform cherry shine group buy interest check vendor extras restock proxy shipping build desk mat cable coiled
artisan enamel anodised cerakote frosted engraved badge knob encoder matrix debounce scan rate polling wireless
battery daughterboard screw tape mod ping rattle wobble tight smooth scratchy heavy medium light typing angle
wrist rest sound test bench tuning swap desolder pump tweezers puller opener colourway kit base board glacier
`);

/** id: [name in the menu, words]. The ids are saved with every score, so don't change them. */
export const LISTS = {
  common: ['Common words (200)', COMMON],
  everyday: ['Everyday words (1,300)', EVERYDAY],
  wide: ['Longer, harder words (3,800)', WIDE],
  keyboard: ['Keyboard talk', KEYBOARD],
};
