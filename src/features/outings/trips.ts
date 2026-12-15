/** The outings themselves: places, moments and choices. `{n}` is the companion's name. */
import type { Mood } from '@/assets/characters';

interface Choice {
  label: string;
  mood: Mood;
  then: string;
}
export interface OutingDef {
  id: string;
  title: string;
  blurb: string;
  /** a study place, drawn by PlaceVignette */
  place: string;
  beats: Array<{ text: string; choices: [Choice, Choice] }>;
  memory: string;
}

export const OUTINGS: OutingDef[] = [
  {
    id: 'blossom-picnic',
    title: 'Blossom picnic',
    blurb: 'A basket, a flask, petals in the tea.',
    place: 'sakura-garden',
    beats: [
      {
        text: '{n} has found the best seat under the blossom and is guarding it.',
        choices: [
          { label: 'Unroll the blanket', mood: 'happy', then: '{n} tests all four corners, then sits in the middle.' },
          { label: 'Look for a sunnier spot', mood: 'walk', then: 'You walk one whole lap and come back. This was the sunniest spot.' },
        ],
      },
      {
        text: 'What comes out of the basket first?',
        choices: [
          { label: 'Strawberry sandwiches', mood: 'eat', then: 'One each. {n} gives you the crust, which is an honour.' },
          { label: 'The flask of tea', mood: 'break', then: 'A petal lands in the cup. {n} says it counts as sugar.' },
        ],
      },
      {
        text: 'The breeze picks up and the whole tree lets go at once.',
        choices: [
          { label: 'Try to catch one', mood: 'play', then: '{n} catches four. You catch one, and it’s the best one.' },
          { label: 'Lie back and watch', mood: 'sleep', then: 'For a while nobody says anything at all.' },
        ],
      },
    ],
    memory: 'There’s a petal pressed in {n}’s notebook.',
  },
  {
    id: 'stargazing',
    title: 'Stargazing',
    blurb: 'One telescope, one blanket, no hurry.',
    place: 'space',
    beats: [
      {
        text: 'It takes a minute for your eyes to get used to the dark.',
        choices: [
          { label: 'Wait for it', mood: 'idle', then: 'First ten stars. Then, all together, the rest.' },
          { label: 'Let {n} look first', mood: 'focus', then: '{n} looks through the wrong end and reports that you are very far away.' },
        ],
      },
      {
        text: 'There’s a shape up there that isn’t on the map.',
        choices: [
          { label: 'Name it after {n}', mood: 'cheer', then: 'It’s official. {n} has a constellation and is being very normal about it.' },
          { label: 'Name it The Teapot', mood: 'happy', then: 'It does have a spout, once you see it.' },
        ],
      },
      {
        text: 'Something bright crosses the whole sky.',
        choices: [
          { label: 'Make a wish', mood: 'wave', then: '{n} wishes too, and won’t say what for.' },
          { label: 'Just watch it go', mood: 'idle', then: 'Gone in a second. You both keep looking where it was.' },
        ],
      },
    ],
    memory: 'The map now has one extra constellation, in pencil.',
  },
  {
    id: 'snow-day',
    title: 'Snow day',
    blurb: 'Cold noses, then cocoa.',
    place: 'winter-lodge',
    beats: [
      {
        text: 'It snowed all night and nobody has walked in it yet.',
        choices: [
          { label: 'Make the first footprints', mood: 'walk', then: '{n} steps exactly in yours, all the way across and back.' },
          { label: 'Build something', mood: 'build', then: 'It was going to be a castle. It’s a very good lump.' },
        ],
      },
      {
        text: '{n}’s nose has gone pink.',
        choices: [
          { label: 'Share your scarf', mood: 'happy', then: 'It goes round twice, with enough left for a bow.' },
          { label: 'Race to the door', mood: 'play', then: '{n} wins by a whisker. You let it happen. Mostly.' },
        ],
      },
      {
        text: 'Inside, the kettle is nearly there.',
        choices: [
          { label: 'Cocoa, extra marshmallows', mood: 'eat', then: '{n} counts them out. You get one more.' },
          { label: 'Sit by the fire first', mood: 'sleep', then: 'Warm paws, slow blinks. The cocoa can wait.' },
        ],
      },
    ],
    memory: 'One mitten is still drying by the fire.',
  },
  {
    id: 'seaside',
    title: 'A day by the sea',
    blurb: 'Pockets full of shells by lunchtime.',
    place: 'seaside-cafe',
    beats: [
      {
        text: 'You can hear the sea before you can see it.',
        choices: [
          { label: 'Run the last bit', mood: 'play', then: '{n} reaches the water, meets the water, and reconsiders.' },
          { label: 'Take the long path', mood: 'walk', then: 'Past the boats, past the gulls. {n} greets every one.' },
        ],
      },
      {
        text: 'There’s something shiny in the sand.',
        choices: [
          { label: 'Dig it up', mood: 'garden', then: 'A spoon! Somebody’s lost spoon, home from a long voyage.' },
          { label: 'Leave it for the crabs', mood: 'wave', then: 'A small claw comes up, waves, and takes it.' },
        ],
      },
      {
        text: 'The tide is turning and the light’s gone gold.',
        choices: [
          { label: 'Draw the view', mood: 'paint', then: '{n} draws you, with the sea behind. The ears are generous.' },
          { label: 'One more shell', mood: 'happy', then: 'It was never going to be one more shell.' },
        ],
      },
    ],
    memory: 'A shell sits on the windowsill, still a bit sandy.',
  },
];
