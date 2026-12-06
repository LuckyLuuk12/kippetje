import type { Messages } from './en.ts';

const fmt = (n: number) => n.toLocaleString('nl-NL');

export const nl: Messages = {
	locale: 'nl-NL',
	brand: 'Het Kippetjes Spel',
	meta: {
		description: 'Ontwijk de vallende kippen en klim naar de top van het wereldwijde klassement.'
	},
	nav: {
		play: 'Spelen',
		leaderboard: 'Klassement',
		login: 'Inloggen',
		logout: 'Uitloggen',
		language: 'Language: English',
		languageShort: 'EN'
	},
	home: {
		kicker: 'Tok tok tok… daar komen ze!',
		lead: 'Het regent kippen. Ontwijk elke hen, haan en kuiken die uit de lucht valt, spring over de aanstormende hanen en vang de zeldzame gouden kip voor een bonus. Hoe lang hou jij het vol?',
		play: 'Nu spelen',
		signupPlay: 'Aanmelden & spelen',
		guestPlay: 'Speel als gast',
		yourBest: (best, rank) => `Jouw record: ${fmt(best)} · plek #${rank}`,
		flockTitle: 'Maak kennis met de kippen',
		flockSub: 'Hoe langer je overleeft, hoe lastiger de kippen worden.',
		topTitle: 'Beste ontwijkers',
		fullLeaderboard: 'Volledig klassement →'
	},
	controls: {
		title: 'Besturing',
		move: 'Lopen',
		jump: 'Springen',
		fastFall: 'Sneller landen',
		pointer: 'Muis / aanraken',
		pointerHint: 'Volgen, klik/tik om te springen',
		pause: 'Pauze',
		mute: 'Geluid aan/uit'
	},
	chickens: {
		hen: {
			name: 'Witte Hen',
			blurb: 'De klassieker. Rustig en voorspelbaar.',
			detail:
				'Valt in een rustig tempo recht naar beneden. Stap opzij, laat hem landen en hij waggelt weg.'
		},
		brown: {
			name: 'Bruine Kip',
			blurb: 'Net wat sneller dan de witte.',
			detail: 'Net als de witte hen, alleen sneller. Hou wat meer afstand.'
		},
		rooster: {
			name: 'Haan',
			blurb: 'Landt en stormt dan vooruit over de grond. Spring eroverheen!',
			detail:
				'Groot en traag in de lucht, maar na de landing is hij nog niet klaar: hij kraait en stormt over de grond de kant op waar hij naar kijkt.'
		},
		bouncer: {
			name: 'Stuiterkip',
			blurb: 'Stuitert een paar keer rond voordat hij stil ligt.',
			detail:
				'Een rubberen kip die een paar keer over het veld stuitert, elke sprong wat lager. Levert pas punten op als hij stil ligt.'
		},
		sprinter: {
			name: 'Sprinter',
			blurb: 'Verschijnt ver achter het veld en sprint er dan dwars overheen.',
			detail:
				'Verschijnt klein in de verte aan één kant, rent naar het veld en sprint dan over de grond naar de andere kant.'
		},
		chick: {
			name: 'Kuikentje',
			blurb: 'Klein, snel en een beetje wiebelig.',
			detail:
				'Klein en snel, en wiebelt onderweg naar links en rechts. Daardoor is hij lastig in te schatten.'
		},
		silkie: {
			name: 'Zijdehoen',
			blurb: 'Zweeft zigzaggend naar beneden.',
			detail:
				'Zweeft langzaam in brede zigzags naar beneden. Let op waar hij heen gaat, niet waar hij nu is.'
		},
		diver: {
			name: 'Zwarte Duiker',
			blurb: 'Begint lui en duikt dan omlaag. Opletten!',
			detail:
				'Hangt even lui in de lucht, kantelt dan voorover en duikt razendsnel omlaag. Ga opzij zodra hij begint te kantelen.'
		},
		plof: {
			name: 'Plofkip',
			blurb: 'Dik, traag en ontploft bij de landing.',
			detail:
				'Een vette plofkip met een brandend lontje. Ontploft bij de landing en vaagt met zijn drukgolf alle kippen in de buurt weg, ook in de lucht.'
		},
		rhode: {
			name: 'Rhode Island Red',
			blurb: 'Zeldzaam! Vang hem voor een extra leven.',
			detail:
				'Een echt ras met diep roodbruine veren en een gloeiend hartje. Vang hem voor één leven terug.'
		},
		golden: {
			name: 'Gouden Kip',
			blurb: 'Zeldzaam! Vang hem voor bonuspunten.',
			detail:
				'Zeldzaam en glanzend. Deze wil je wél raken: loop of spring ertegenaan voor bonuspunten. Kost nooit een leven.'
		}
	},
	guide: {
		title: 'Maak kennis met de kippen',
		hint: 'Wijs of tik een kip aan om te zien wat hij doet.',
		speed: 'Snelheid',
		size: 'Grootte',
		points: 'Punten',
		appears: 'Verschijnt',
		fromStart: 'vanaf het begin',
		after: (s) => `na ${s} sec`,
		sizes: { small: 'klein', medium: 'gemiddeld', large: 'groot' },
		pointsLanded: (n) => `+${n} als hij landt`,
		pointsCaught: (n) => `+${n} als je hem vangt`,
		groundTitle: 'Ook op de grond gevaarlijk!',
		groundText:
			'Na de landing stormt de haan over de grond de kant op waar hij tijdens de val naar keek. Spring eroverheen, anders raakt hij je.',
		bounceTitle: 'Bij elke stuiter gevaarlijk!',
		bounceText:
			'Na de landing veert hij weer omhoog en stuitert hij opzij verder. Blijf uit de buurt tot hij stil ligt.',
		sprintTitle: 'Komt van achteren!',
		sprintText:
			'Een fluitje en een kleine kip in de verte betekenen dat er een sprint aankomt. Spring eroverheen als hij langs rent.',
		pointsSettled: (n) => `+${n} als hij stil ligt`,
		pointsPassed: (n) => `+${n} als hij voorbij is`,
		explodeTitle: 'Ontploft bij de landing!',
		explodeText: 'Blijf uit de rode cirkel of spring. Weggevaagde kippen leveren gewoon punten op.',
		lifeTitle: 'Vang deze voor een leven!',
		lifeText: 'Verschijnt alleen, en zelden, als je een leven mist.',
		pointsLife: '+1 leven als je hem vangt',
		catchTitle: 'Deze moet je vangen!',
		catchText: 'De gouden kip raken is goed: je krijgt punten in plaats van een leven te verliezen.'
	},
	howTo: {
		title: 'Zo speel je',
		walk: 'Naar links en rechts lopen',
		jump: 'Springen (ingedrukt houden voor hoger)',
		drop: 'Sneller landen tijdens een sprong',
		pointer: 'Muis of aanraken: volg de aanwijzer, klik of tik om te springen',
		or: 'of',
		rules: [
			'Ontwijk de vallende kippen. Zijn je levens op, dan is het game over.',
			'Elke kip die je ontwijkt levert punten op, plus 10 per seconde dat je overleeft.',
			'Hanen en sprinters rennen over de grond: spring eroverheen!',
			'Vang de gouden kip voor bonuspunten.'
		]
	},
	bonus: 'bonus',
	difficulty: {
		label: 'Moeilijkheid',
		names: { easy: 'Makkelijk', normal: 'Normaal', hard: 'Moeilijk', insane: 'Krankzinnig' },
		hint: (lives, mul) =>
			`${lives} ${lives === 1 ? 'leven' : 'levens'} · punten ×${mul.toLocaleString('nl-NL')}`
	},
	seed: {
		label: 'Seed',
		placeholder: 'willekeurig',
		randomize: 'Kies een willekeurige seed',
		hint: 'Zelfde seed + moeilijkheid = zelfde kippen.',
		play: (seed) => `Speel seed ${seed}`,
		copy: 'Seed kopiëren',
		copied: 'Gekopieerd!'
	},
	leaderboard: {
		title: 'Wereldwijd klassement',
		sub: 'Beste score per speler en moeilijkheid. Klik op een seed om precies dezelfde kippen te spelen.',
		seed: 'Seed',
		play: 'Spelen',
		you: (rank, best, games) =>
			`Je staat op plek #${rank} met een record van ${fmt(best)} uit ${games} ${games === 1 ? 'potje' : 'potjes'}.`,
		empty: 'Nog geen scores. Wees de eerste kippenontwijker!',
		rank: '#',
		player: 'Speler',
		best: 'Record',
		games: 'Potjes'
	},
	auth: {
		loginTitle: 'Inloggen',
		registerTitle: 'Account maken',
		username: 'Gebruikersnaam',
		usernameHint: '3–20 letters, cijfers, _ of -. Zichtbaar in het klassement.',
		password: 'Wachtwoord',
		passwordHint: 'Minstens 8 tekens.',
		submitLogin: 'Inloggen',
		submitRegister: 'Account maken & spelen',
		pending: 'Even geduld…',
		orGuest: 'Eerst proberen zonder account?',
		playAsGuest: 'speel als gast',
		guestHint: 'Scores van gasten worden niet opgeslagen en staan niet in het klassement.',
		errors: {
			missing: 'Vul beide velden in.',
			invalid: 'Onjuiste gebruikersnaam of wachtwoord.',
			badUsername: 'Gebruikersnaam: 3–20 tekens, alleen letters, cijfers, _ of -.',
			badPassword: 'Het wachtwoord moet 8–128 tekens lang zijn.',
			taken: 'Die gebruikersnaam is al bezet.'
		}
	},
	game: {
		loading: 'Het kippenhok wordt opgewarmd…',
		webglError: 'De 3D-engine kon niet starten. Staat WebGL aan in je browser?',
		ready: 'Klaar om te ontwijken?',
		start: 'Start',
		yourBest: (best) => `Jouw record: ${fmt(best)}`,
		score: 'Score',
		livesLeft: (n) => `Nog ${n} levens`,
		pause: 'Pauze',
		resume: 'Verder spelen',
		paused: 'Gepauzeerd',
		pressEsc: 'of druk op',
		gameOver: 'Game over!',
		summary: (time, dodged, golden) =>
			`${time} overleefd · ${dodged} kippen ontweken · ${golden} goud`,
		saving: 'Je score wordt opgeslagen…',
		newBest: 'Nieuw persoonlijk record!',
		bestLine: (best) => `Record ${fmt(best)}`,
		rankLine: (rank) => `plek #${rank} wereldwijd`,
		playAgain: 'Opnieuw spelen',
		share: 'Daag iemand uit',
		shareSeed: 'Deel deze seed',
		linkCopied: 'Link gekopieerd!',
		shareText: (score, seed, difficulty) =>
			`Ik haalde ${fmt(score)} punten in Het Kippetjes Spel (seed ${seed}, ${difficulty}). Kun jij dat verslaan?`,
		seedShareText: (seed, difficulty) =>
			`Probeer dit potje van Het Kippetjes Spel: seed ${seed}, ${difficulty}.`,
		challengeTitle: (name, score) => `${name} daagt je uit: versla ${fmt(score)}!`,
		challengeWon: (name, score) => `Je hebt ${name} verslagen (${fmt(score)})!`,
		challengeLost: (name, gap) => `${name} staat nog ${fmt(gap)} punten voor.`,
		guest: 'Gast',
		guestBest: (best) => `Gastrecord: ${fmt(best)}`,
		guestSaved: 'Scores van gasten komen niet in het klassement.',
		guestCta: 'Account maken',
		sameSeed: 'Zelfde seed nog eens',
		menu: 'Instellingen wijzigen',
		newSeed: 'Nieuwe seed',
		seedLine: (seed, difficulty) => `Seed ${seed} · ${difficulty}`,
		leaderboard: 'Klassement',
		offline: 'De server was niet bereikbaar, dus deze score is niet opgeslagen.',
		saveFailed: 'De score kon niet worden opgeslagen.',
		rejected: 'De server heeft deze score geweigerd.',
		popupHit: 'Tok!',
		popupKo: 'KO!',
		music: 'Muziek',
		sound: 'Geluidseffecten',
		gameArea: 'Speelveld'
	},
	error: {
		title: 'Er ging iets mis',
		notFound: 'Pagina niet gevonden',
		home: 'Terug naar de boerderij'
	}
};
