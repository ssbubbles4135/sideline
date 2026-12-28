export const SKILLS = ["Warm-up", "Dribbling", "Passing", "Shooting", "Defending", "Match play"] as const;
export type Skill = (typeof SKILLS)[number];
export const FOCUSES = ["Dribbling", "Passing", "Shooting", "Defending"] as const;
export type Focus = (typeof FOCUSES)[number];

export type Drill = { id: string; name: string; skill: Skill; minutes: number; notes: string };

const drill = (id: string, name: string, skill: Skill, minutes: number, setup: string, coach: string, change: string): Drill => ({
  id, name, skill, minutes, notes: `Set up: ${setup}\n\nCoach: ${coach}\n\nChange it: ${change}`,
});

export const DRILLS: Drill[] = [
  drill("ball-tag", "Ball tag", "Warm-up", 8, "A 20-step square. Everyone has a ball except two taggers.",
    "Keep the ball close and look up for space.", "Add a tagger, or shrink the square."),
  drill("moving-gates", "Moving gates", "Warm-up", 8, "Scatter pairs of cones as small gates. Pairs share a ball and pass through as many gates as they can.",
    "Move as soon as you've passed. Talk to your partner.", "Allow only the weaker foot."),
  drill("traffic-lights", "Traffic lights", "Dribbling", 10, "Each player dribbles in a square. Call green to go, yellow to slow down and red to stop with a foot on the ball.",
    "Small touches. Use both feet.", "Hold up colored cones instead of calling, so heads stay up."),
  drill("one-v-one-gates", "1v1 to two gates", "Dribbling", 12, "Pairs in a 15-step channel with a gate at each corner of the far end. The attacker tries to dribble through either gate.",
    "Attack at speed, then change direction. Protect the ball with your body.", "Make the gates wider to help attackers."),
  drill("shark-tank", "Shark tank", "Dribbling", 10, "Dribblers cross a square while two sharks try to kick balls out. Players who lose their ball become sharks.",
    "Look for the gap before you go. Speed up into space.", "Give the sharks a smaller zone to patrol."),
  drill("four-v-one", "Keep-away 4v1", "Passing", 12, "A 10-step square with four passers outside and one defender inside. Swap the defender every minute.",
    "Open your body so you can see two passes. Move to help the ball.", "Add a second defender, or make the square bigger."),
  drill("pass-and-follow", "Pass and follow", "Passing", 10, "Four cones in a diamond with players at each. Pass to the next cone, then run to it.",
    "Firm passes to the front foot. Take the first touch toward the next cone.", "Reverse direction on your call, or add a second ball."),
  drill("end-zone", "End zone game", "Passing", 15, "Two teams on a small field with an end zone at each end. Score by passing to a teammate running into the zone.",
    "Look forward first. Time the run so you arrive with the ball.", "Add a neutral player who always helps the team with the ball."),
  drill("pass-shoot", "Lay-off and shoot", "Shooting", 12, "Players line up 15 steps from goal. Pass to a teammate at the edge, get the ball back and shoot. Rotate roles.",
    "Plant your foot beside the ball. Aim for the corners.", "Add a passive defender."),
  drill("two-v-one-goal", "2v1 to goal", "Shooting", 15, "Two attackers start at halfway against one defender and a goalkeeper. Start the next group as soon as play ends.",
    "Make the defender choose. Shoot early if there's space.", "Add a recovering defender who starts behind."),
  drill("closing-down", "Closing down", "Defending", 10, "Pairs 10 steps apart. The defender passes, then runs to pressure while the attacker tries to dribble past.",
    "Run fast, then slow down with small steps. Stay side-on and patient.", "Give the attacker two gates to choose from."),
  drill("protect-goal", "2v2 protect the goal", "Defending", 15, "Two attackers against two defenders with one goal. Defenders score by dribbling out past halfway.",
    "Nearest player presses, the other covers behind. Keep talking.", "Add a third attacker."),
  drill("small-sided", "Small-sided game", "Match play", 20, "Even teams on a short field with small goals. Restart quickly with a spare ball.",
    "Let them play. Pick one thing from today to praise.", "Goals from today's skill count double."),
  drill("four-goals", "Four-goal game", "Match play", 20, "Two teams each attack two small goals set wide apart.",
    "If one side is busy, switch to the other. Spread out when you have the ball.", "Add a neutral player."),
];
