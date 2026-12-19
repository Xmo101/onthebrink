// Each chapter has a course, a story challenge and an optional VHS discovery.
// The two routes through chapter three lead to the same mortgage payment.
export const stages = [
  {
    name: 'Venice Beach', event: 'Soul Skaters', kind: 'Boardwalk', length: 620, prize: 100, target: 5000, limit: 90,
    story: 'Dad threw his back out. We’re $800 short on the mortgage, and my shift washing dogs won’t cover it. The crew talked Pup ’n’ Suds into sponsoring our first jam. Now we have to give them a show.',
    goal: 'Grind 2 rails, score 5,000 and reach the pier in 90 seconds.',
    tip: 'The hill to the pier forks all the way down. Line up with a rail to lock on, tap tricks while grinding and pump off the kickers.',
    tape: 'The original four', hint: 'Ride the right rail just past the first hurdle.',
    note: 'A sun-bleached label reads “Peter, Jordy, Gabriella & B.” Below it, in a different pen, “SOUL SKATERS.” No sponsors on this one.',
  },
  {
    name: 'Pacific High', event: 'Hall Pass', kind: 'Hallway race', length: 540, prize: 100,
    story: 'They hung a NO SKATING sign right over the trophy case. Someone stuck an X-Bladz tryout flyer on it. The scouts want a race from the lockers to the gym. I’ve got until the next bell.',
    goal: 'Beat both X-Bladz racers to the gym.',
    tip: 'The campus runs downhill from the front steps to the gym. Tuck in behind a racer to draft, pick the rail lines through the quad and clear the pool by the boards or a kicker.',
    tape: 'Nunya', hint: 'Hit the ramp just left of center at 165 m.',
    note: 'Found in locker 98. The tape sleeve asks what business a skater has in a school hallway. Someone wrote “NUNYA” in permanent marker.',
  },
  {
    name: 'Canyon Road', event: 'Loose Gravel', kind: 'Downhill', length: 580, prize: 200, target: 6, limit: 28,
    story: 'Pup ’n’ Suds doubled our pay for the team exhibition. Somebody spilled gravel on the hill. I’m dropping in first to show the crew a safe line. No one gets hurt for a race.',
    goal: 'Clear 6 of 8 gravel patches.',
    tip: 'Watch the crew split around the orange markers. Follow a safe line or jump the loose stones.',
    tape: 'The dog wash', hint: 'Stay left after the fourth gravel patch.',
    note: 'A paw print on the case and a smear of shampoo. Pup ’n’ Suds is the only skate sponsor on the circuit that pays in cash and flea baths.',
  },
  {
    name: 'Sunset Vert', event: 'The Finals', kind: 'Halfpipe', seconds: 45, target: 12000, prize: 400,
    story: 'Team Pup ’n’ Suds on one deck. X-Bladz on the other. Dad made it to the stands in his back brace. 45 seconds to bring home that last $400, and I finally remember why I skate.',
    goal: 'Hit 4 crew calls and score 12,000 in 45s.',
    tip: 'The crew calls a trick before each jump. Land it for a bonus. Pump near the lip for more airtime. Your last jump counts.',
    tape: 'The silver skates', hint: 'Land three different tricks in a single air.',
    note: 'An old library card is tucked inside. “Hans Brinker, or The Silver Skates,” by Mary Mapes Dodge. A little piece of history behind the 1998 movie.',
  },
]

export const park = {
  name: 'Venice Skate Park', event: 'Pup ’n’ Suds Jam', seconds: 75, target: 12000,
  goal: 'Find 5 paws and score 12,000.',
}

export const savings = chapter => stages.slice(0, chapter).reduce((n, s) => n + s.prize, 0)

export function chapter(index, sponsored) {
  const stage = stages[index]
  if (!sponsored) return stage
  if (index === 2) return { ...stage,
    event: 'On the Clock',
    story: 'The X-Bladz jersey still has the price tag on it. They’ll pay $200 if I make the cutoff. The crew won’t even look at me. I can see gravel on the hill from here.',
    goal: `Finish in ${stage.limit} seconds or less.`,
    tip: 'Hold accelerate and draft behind a teammate for extra speed. Land tricks off the ramps to beat the clock.',
  }
  if (index === 3) return { ...stage,
    story: 'X-Bladz paid up. They wanted me to ditch my friends for good, too. I handed back the jersey. The crew saved me a place on the Pup ’n’ Suds deck. 45 seconds and $400 to go.',
  }
  return stage
}

// Distances in metres along the course. The renderer shares these dimensions.
export function course(index) {
  const features = []
  const add = (type, d, x, width, length, height) =>
    features.push({ type, d, x, width, length, height, used: false })
  const tape = (d, x, h) => add('tape', d, x, 2.45, 1, h)
  const barrier = (d, x, width = 3.4) => add('hurdle', d, x, width, .65, .86)
  const ramp = (d, x) => add('ramp', d, x, 3.25, 5.5, 1.36)
  const rail = (d, x, length = 15) => add('rail', d, x, 1.85, length, .72)
  const gravel = (d, x, width) => add('gravel', d, x, width, 5, .08)
  if (index === 0) {
    rail(5, -3.7, 23); ramp(32, 0); rail(52, 0, 12)
    barrier(76, -2.8); rail(94, 3.8); tape(101, 3.8, 1.75)
    ramp(97, -2); rail(118, -2); barrier(143, -3.5)
    rail(156, 2); ramp(163, 4); barrier(187, 1.8, 5)
    ramp(194, -3.8); rail(220, 3.5, 17); barrier(250, 0)
    rail(263, -3.6); ramp(270, 3.5); rail(289, 3.5)
    barrier(312, -3.8); barrier(312, 3.8); ramp(321, 0)
    rail(345, -1.1); ramp(354, 3.5); rail(375, -2)
    barrier(391, 3.3); rail(393, -2); ramp(407, 1.2); ramp(431, -3.7)
    ramp(431, 3.7); barrier(440, 0); rail(455, 3.7)
    rail(480, -3.75); ramp(496, -3.75); barrier(514, 0, 4.5); ramp(536, 4)
    rail(547, -3.8); barrier(565, -1.8, 4.4)
    ramp(575, 1.4); rail(595, 1.4, 12)
  } else if (index === 1) {
    // Slalom, hop or take the outside rail into the kicker.
    rail(14, 3.6, 19); barrier(49, -2.1, 7.8)
    ramp(68, 3.6); barrier(82, 2, 8)
    rail(104, 0, 22); barrier(118, -3.85, 4.3); barrier(118, 3.85, 4.3)
    barrier(147, -2.25, 7.5)
    rail(162, 3.7, 22); ramp(165, -1.4); tape(178, -1.4, 3.55)
    barrier(180, -2.1, 7.8)
    rail(201, -3.5, 25); barrier(218, 2.3, 7.4)
    ramp(246, -3.6); barrier(260, -2.4, 7.2)
    rail(284, 0, 22); barrier(298, -3.95, 4.1); barrier(298, 3.95, 4.1)
    ramp(319, 3.6); barrier(333, 1.85, 8.3); barrier(364, -2.4, 7.2)
    ramp(394, -1.4); barrier(408, -2.1, 7.8)
    rail(432, 3.4, 19); barrier(462, 1.95, 8.1)
    ramp(485, 0); barrier(499, 0, 6.4)
    barrier(524, -4, 4); barrier(524, 4, 4)
  } else if (index === 2) {
    rail(24, 3.65, 25); ramp(40, -2.35); gravel(53, -2.45, 7.1)
    rail(90, -3.6, 20); gravel(105, 1.95, 8.1)
    ramp(126, 3.8); rail(155, 3.8); gravel(157, -2.05, 7.9)
    ramp(204, 2.2); gravel(217, 2, 8); tape(245, -4.1, 1.1)
    rail(261, 3.7, 20); ramp(280, -.4); gravel(294, 0, 7.8)
    rail(307, -.4, 20); ramp(343, -2.65); gravel(357, -2, 8)
    ramp(386, 3.5); rail(405, -3.6, 26); gravel(421, 2, 8)
    rail(460, 0, 21); gravel(512, -1.8, 8.4)
    rail(544, -3.6, 21); ramp(545, 2.1)
  }
  return features.sort((a, b) => a.d - b.d)
}
