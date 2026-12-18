// Each chapter has a course, a story challenge and an optional VHS discovery.
// The two routes through chapter three lead to the same mortgage payment.
export const stages = [
  {
    name: 'Venice Beach', event: 'Soul Skaters', kind: 'Boardwalk', length: 620, prize: 100, target: 1800,
    story: 'Dad threw his back out. We’re $800 short on the mortgage, and my shift washing dogs won’t cover it. The crew talked Pup ’n’ Suds into sponsoring our first jam. Now we have to give them a show.',
    goal: 'Land a grind and score 1,800.',
    tip: 'Steer straight onto a rail. Jump off, then tap a trick in the air. Mix moves to multiply your points.',
    tape: 'The original four', hint: 'Ride the right rail just past the first hurdle.',
    note: 'A sun-bleached label reads “Peter, Jordy, Gabriella & B.” Below it, in a different pen, “SOUL SKATERS.” No sponsors on this one.',
  },
  {
    name: 'Pacific High', event: 'Hall Pass', kind: 'Hallway race', length: 540, prize: 100,
    story: 'They hung a NO SKATING sign right over the trophy case. Someone stuck an X-Bladz tryout flyer on it. The scouts want a race from the lockers to the gym. I’ve got until the next bell.',
    goal: 'Beat the X-Bladz racer.',
    tip: 'Hold accelerate. Jump the barricades or go around. A clean trick landing gives you a burst of speed.',
    tape: 'Nunya', hint: 'Hit the ramp just left of center at 165 m.',
    note: 'Found in locker 98. The tape sleeve asks what business a skater has in a school hallway. Someone wrote “NUNYA” in permanent marker.',
  },
  {
    name: 'Canyon Road', event: 'Loose Gravel', kind: 'Downhill', length: 580, prize: 200, target: 6, limit: 33,
    story: 'Pup ’n’ Suds doubled our pay for the team exhibition. Somebody spilled gravel on the hill. I’m dropping in first to show the crew a safe line. No one gets hurt for a race.',
    goal: 'Clear 6 of 8 gravel patches.',
    tip: 'Steer around the orange markers or jump the loose stones. Brake to make a tight turn.',
    tape: 'The dog wash', hint: 'Stay left after the fourth gravel patch.',
    note: 'A paw print on the case and a smear of shampoo. Pup ’n’ Suds is the only skate sponsor on the circuit that pays in cash and flea baths.',
  },
  {
    name: 'Sunset Vert', event: 'The Finals', kind: 'Halfpipe', seconds: 60, target: 7500, prize: 400,
    story: 'Team Pup ’n’ Suds on one deck. X-Bladz on the other. Dad made it to the stands in his back brace. One minute to bring home that last $400, and I finally remember why I skate.',
    goal: 'Match X-Bladz at 7,500 in 60 seconds.',
    tip: 'You launch automatically. Pump on the way up, then tap different tricks in sequence. Your last jump counts.',
    tape: 'The silver skates', hint: 'Land three different tricks in a single air.',
    note: 'An old library card is tucked inside. “Hans Brinker, or The Silver Skates,” by Mary Mapes Dodge. A little piece of history behind the 1998 movie.',
  },
]

export const savings = chapter => stages.slice(0, chapter).reduce((n, s) => n + s.prize, 0)

export function chapter(index, sponsored) {
  const stage = stages[index]
  if (!sponsored) return stage
  if (index === 2) return { ...stage,
    event: 'On the Clock',
    story: 'The X-Bladz jersey still has the price tag on it. They’ll pay $200 if I make the cutoff. The crew won’t even look at me. I can see gravel on the hill from here.',
    goal: 'Finish in 33 seconds or less.',
    tip: 'Hold accelerate and dodge the gravel. Land tricks for extra speed. You can switch teams before the run.',
  }
  if (index === 3) return { ...stage,
    story: 'X-Bladz paid up. They wanted me to ditch my friends for good, too. I handed back the jersey. The crew saved me a place on the Pup ’n’ Suds deck. One minute and $400 to go.',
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
    rail(156, 0); ramp(163, 4); barrier(187, 1.8, 5)
    ramp(194, -3.8); rail(220, 3.5, 17); barrier(250, 0)
    rail(263, -3.6); ramp(270, 3.5); rail(289, 3.5)
    barrier(312, -3.8); barrier(312, 3.8); ramp(321, 0)
    rail(345, -1.1); ramp(354, 3.5); rail(375, -2)
    barrier(391, 3.3); rail(393, -2); ramp(431, -3.7)
    ramp(431, 3.7); barrier(440, 0); rail(455, 3.7)
    rail(480, 0); barrier(514, 0, 4.5); ramp(536, 4)
    rail(547, -3.8); barrier(565, -1.8, 4.4)
    ramp(575, 1.4); rail(595, 1.4, 12)
  } else if (index === 1) {
    rail(19, 3.8); barrier(46, 0, 4.4)
    ramp(65, -3.7); rail(63, 2.8); barrier(82, -2)
    barrier(114, -3.8); barrier(114, 3.8); barrier(145, -.8, 7.7)
    rail(162, 3.8); ramp(165, -1.4); tape(178, -1.4, 3.55)
    barrier(218, 2, 6); ramp(242, -3.5); barrier(256, -2, 7)
    rail(290, 0); barrier(303, -3.8); barrier(303, 3.8)
    ramp(322, 3.9); barrier(341, 2, 6); barrier(361, -2, 6)
    ramp(399, -1); barrier(413, -2.6, 6); rail(428, 3)
    barrier(458, .9, 6); ramp(478, 0); barrier(491, 0, 7.4)
  } else if (index === 2) {
    gravel(53, -2.5, 7); gravel(108, 2, 8)
    rail(128, 3.6); gravel(165, -3, 6)
    ramp(196, 2.4); gravel(210, 2, 8); tape(245, -4.1, 1.1)
    gravel(284, 0, 6); gravel(337, -1.9, 8.2)
    ramp(370, -3.2); rail(373, 3.4); gravel(419, 2, 8)
    gravel(495, -1.5, 9); ramp(533, 0)
  }
  return features.sort((a, b) => a.d - b.d)
}
