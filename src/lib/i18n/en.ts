import type { ChickenKind } from '#lib/game/chickens.ts';
import type { Difficulty } from '#lib/game/rules.ts';

const fmt = (n: number, locale = 'en-US') => n.toLocaleString(locale);

export const en = {
	locale: 'en-US',
	brand: 'The Chicken Game',
	meta: {
		description: 'Dodge the falling chickens and climb the global leaderboard.'
	},
	nav: {
		play: 'Play',
		leaderboard: 'Leaderboard',
		login: 'Log in',
		logout: 'Log out',
		language: 'Taal: Nederlands',
		languageShort: 'NL'
	},
	home: {
		kicker: 'Cluck cluck… incoming!',
		lead: "It's raining chickens. Dodge every hen, rooster and chick that drops from the sky, jump over the charging roosters, and grab the rare golden one for a bonus. How long can you last?",
		play: 'Play now',
		signupPlay: 'Sign up & play',
		guestPlay: 'Play as guest',
		yourBest: (best: number, rank: number) => `Your best: ${fmt(best)} · rank #${rank}`,
		flockTitle: 'Meet the flock',
		flockSub: 'Tougher birds join the party the longer you survive.',
		topTitle: 'Top dodgers',
		fullLeaderboard: 'Full leaderboard →'
	},
	controls: {
		title: 'Controls',
		move: 'Move',
		jump: 'Jump',
		fastFall: 'Drop faster',
		pointer: 'Mouse / touch',
		pointerHint: 'Follow, click/tap to jump',
		pause: 'Pause',
		mute: 'Sound on/off'
	},
	chickens: {
		hen: {
			name: 'White Hen',
			blurb: 'The classic. Steady and predictable.',
			detail: 'Falls straight down at a steady pace. Step aside, let it land and it waddles off.'
		},
		brown: {
			name: 'Brown Hen',
			blurb: 'A bit quicker than the white one.',
			detail: 'Just like the white hen, only faster. Give yourself a little more room.'
		},
		rooster: {
			name: 'Rooster',
			blurb: 'Lands, then charges ahead along the ground. Jump over it!',
			detail:
				'Big and slow in the air, but not done when it lands: it crows and charges along the ground the way it is facing.'
		},
		bouncer: {
			name: 'Bouncer',
			blurb: 'Bounces around a few times before it settles.',
			detail:
				'A rubbery chicken that bounces across the field a few times, each hop a bit lower. It only scores once it finally settles.'
		},
		sprinter: {
			name: 'Sprinter',
			blurb: 'Lines up far behind the field, then dashes across.',
			detail:
				'Appears small in the distance on one side, runs up to the field, then dashes across the ground to the other side.'
		},
		chick: {
			name: 'Chick',
			blurb: 'Tiny, fast and a little wobbly.',
			detail:
				'Small and fast, and it wobbles left and right on the way down, which makes it hard to read.'
		},
		silkie: {
			name: 'Silkie',
			blurb: 'Floats down zig-zagging on the wind.',
			detail:
				'Drifts down slowly in wide zig-zags. Watch where it is heading, not where it is right now.'
		},
		diver: {
			name: 'Black Diver',
			blurb: 'Starts lazy, then dives. Watch it.',
			detail:
				'Hangs in the air lazily for a moment, then tips forward and dives at high speed. Move away as soon as it starts tipping.'
		},
		plof: {
			name: 'Plofkip',
			blurb: 'Fat, slow, and explodes on landing.',
			detail:
				'A fat broiler with a lit fuse. It explodes on landing, and its blast wave wipes out every chicken nearby, even in the air.'
		},
		rhode: {
			name: 'Rhode Island Red',
			blurb: 'Rare! Catch it for an extra life.',
			detail:
				'A real breed with deep mahogany-red feathers and a glowing heart. Catch it to get one life back.'
		},
		golden: {
			name: 'Golden Chicken',
			blurb: 'Rare! Catch it for bonus points.',
			detail:
				'Rare and shiny. This one you want to touch: walk or jump into it to catch it for bonus points. It never costs a life.'
		}
	} as Record<ChickenKind, { name: string; blurb: string; detail: string }>,
	guide: {
		title: 'Meet the flock',
		hint: 'Hover or tap a chicken to see how it behaves.',
		speed: 'Speed',
		size: 'Size',
		points: 'Points',
		appears: 'Appears',
		fromStart: 'from the start',
		after: (s: number) => `after ${s}s`,
		sizes: { small: 'small', medium: 'medium', large: 'large' },
		pointsLanded: (n: number) => `+${n} when it lands`,
		pointsCaught: (n: number) => `+${n} when caught`,
		groundTitle: 'Still dangerous on the ground!',
		groundText:
			'After landing the rooster charges along the ground in the direction it faced while falling. Jump over it or it will hit you.',
		bounceTitle: 'Dangerous on every bounce!',
		bounceText:
			'It springs back up after landing and keeps bouncing sideways. Stay clear until it settles.',
		sprintTitle: 'Comes from the back!',
		sprintText:
			'A whistle and a small chicken in the distance mean a sprint is coming. When it dashes across, jump over it.',
		pointsSettled: (n: number) => `+${n} when it settles`,
		pointsPassed: (n: number) => `+${n} when it has run past`,
		explodeTitle: 'Explodes on landing!',
		explodeText: 'Stay out of the red circle or jump. Wiped-out chickens still give their points.',
		lifeTitle: 'Catch this one for a life!',
		lifeText: 'Only appears, rarely, when you are missing a life.',
		pointsLife: '+1 life when caught',
		catchTitle: 'Catch this one!',
		catchText: 'Touching the golden chicken is good: it gives points instead of costing a life.'
	},
	howTo: {
		title: 'How to play',
		walk: 'Walk left and right',
		jump: 'Jump (hold for a higher jump)',
		drop: 'Drop faster while jumping',
		pointer: 'Mouse or touch: follow the pointer, click or tap to jump',
		or: 'or',
		rules: [
			'Dodge the falling chickens. Run out of lives and it is game over.',
			'Every chicken that gets past you gives points, plus 10 for every second you survive.',
			'Roosters and sprinters run along the ground: jump over them!',
			'Catch the golden chicken for bonus points.'
		]
	},
	bonus: 'bonus',
	difficulty: {
		label: 'Difficulty',
		names: { easy: 'Easy', normal: 'Normal', hard: 'Hard', insane: 'Insane' } as Record<
			Difficulty,
			string
		>,
		hint: (lives: number, mul: number) =>
			`${lives} ${lives === 1 ? 'life' : 'lives'} · points ×${mul.toLocaleString('en-US')}`
	},
	seed: {
		label: 'Seed',
		placeholder: 'random',
		randomize: 'Pick a random seed',
		hint: 'Same seed + difficulty = same chickens.',
		play: (seed: string) => `Play seed ${seed}`,
		copy: 'Copy seed',
		copied: 'Copied!'
	},
	leaderboard: {
		title: 'Global leaderboard',
		sub: 'Best score per player and difficulty. Click a seed to play the exact same chickens.',
		seed: 'Seed',
		play: 'Play',
		you: (rank: number, best: number, games: number) =>
			`You are #${rank} with a best of ${fmt(best)} over ${games} ${games === 1 ? 'game' : 'games'}.`,
		empty: 'No scores yet. Be the first chicken dodger!',
		rank: '#',
		player: 'Player',
		best: 'Best',
		games: 'Games'
	},
	auth: {
		loginTitle: 'Log in',
		registerTitle: 'Create account',
		username: 'Username',
		usernameHint: '3–20 letters, numbers, _ or -. Shown on the leaderboard.',
		password: 'Password',
		passwordHint: 'At least 8 characters.',
		submitLogin: 'Log in',
		submitRegister: 'Create account & play',
		pending: 'One moment…',
		orGuest: 'No account needed to try it:',
		playAsGuest: 'play as a guest',
		guestHint: 'Guest scores are not saved or shown on the leaderboard.',
		errors: {
			missing: 'Fill in both fields.',
			invalid: 'Wrong username or password.',
			badUsername: 'Username: 3–20 characters, letters, numbers, _ or - only.',
			badPassword: 'Password must be 8–128 characters.',
			taken: 'That username is taken.'
		}
	},
	game: {
		loading: 'Warming up the coop…',
		webglError: 'Could not start the 3D engine. Is WebGL enabled in your browser?',
		ready: 'Ready to dodge?',
		start: 'Start',
		yourBest: (best: number) => `Your best: ${fmt(best)}`,
		score: 'Score',
		livesLeft: (n: number) => `${n} lives left`,
		pause: 'Pause',
		resume: 'Resume',
		paused: 'Paused',
		pressEsc: 'or press',
		gameOver: 'Game over!',
		summary: (time: string, dodged: number, golden: number) =>
			`${time} survived · ${dodged} chickens dodged · ${golden} golden`,
		saving: 'Saving your score…',
		newBest: 'New personal best!',
		bestLine: (best: number) => `Best ${fmt(best)}`,
		rankLine: (rank: number) => `rank #${rank} worldwide`,
		playAgain: 'Play again',
		share: 'Share challenge',
		shareSeed: 'Share this seed',
		linkCopied: 'Link copied!',
		shareText: (score: number, seed: string, difficulty: string) =>
			`I scored ${fmt(score)} in The Chicken Game (seed ${seed}, ${difficulty}). Can you beat it?`,
		seedShareText: (seed: string, difficulty: string) =>
			`Try this run of The Chicken Game: seed ${seed}, ${difficulty}.`,
		challengeTitle: (name: string, score: number) => `${name} challenges you: beat ${fmt(score)}!`,
		challengeWon: (name: string, score: number) => `You beat ${name}'s ${fmt(score)}!`,
		challengeLost: (name: string, gap: number) => `${name} is still ahead by ${fmt(gap)}.`,
		guest: 'Guest',
		guestBest: (best: number) => `Guest best: ${fmt(best)}`,
		guestSaved: 'Guest scores are not saved to the leaderboard.',
		guestCta: 'Create an account',
		sameSeed: 'Same seed again',
		menu: 'Change settings',
		newSeed: 'New seed',
		seedLine: (seed: string, difficulty: string) => `Seed ${seed} · ${difficulty}`,
		leaderboard: 'Leaderboard',
		offline: 'Could not reach the server, so this score was not saved.',
		saveFailed: 'The score could not be saved.',
		rejected: 'The server rejected this score.',
		popupHit: 'Bonk!',
		popupKo: 'KO!',
		music: 'Music',
		sound: 'Sound effects',
		gameArea: 'Game area'
	},
	error: {
		title: 'Something went wrong',
		notFound: 'Page not found',
		home: 'Back to the farm'
	}
};

export type Messages = typeof en;
