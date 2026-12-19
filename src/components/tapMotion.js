import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

import useReduceMotion from '../hooks/useReduceMotion';

// How a button's icon moves when it is tapped (RoundButton's `animation`,
// AppButton's `iconAnimation`), each one pass of `t` from 0 to 1 on the
// native driver:
// fly: the icon flies off to the top right and comes back from the bottom
//   left (Send Interest's paper plane); RoundButton clips it, AppButton
//   fades it out before it leaves.
// pop: squashes, then pops past its size and settles (Shortlist).
// beat: two heartbeats (Like).
// ring: shakes like a ringing phone (Request a Callback).
// unlock: jiggles like a key turning, then hops up and settles (Unlock
//   contact details), the jiggle first, before its dialog fades in over it.
// save: presses down like a stamp, then bounces back up (Save Changes).
// shake: a quick, strong wiggle (the Edit Profile hub's rows, which open
//   their form while it plays).
// shakeStrong: the shake, stronger (the Settings rows and switches).
// wiggle: rocks side to side, slightly enlarged (Share).
const FLY = 14;
export const TAP_ANIMATIONS = {
  fly: {
    duration: 520,
    style: t => ({
      opacity: t.interpolate({
        inputRange: [0, 0.4, 0.5, 0.6, 1],
        outputRange: [1, 0, 0, 0, 1],
      }),
      transform: [
        {
          translateX: t.interpolate({
            inputRange: [0, 0.5, 0.5001, 1],
            outputRange: [0, FLY, -FLY, 0],
          }),
        },
        {
          translateY: t.interpolate({
            inputRange: [0, 0.5, 0.5001, 1],
            outputRange: [0, -FLY, FLY, 0],
          }),
        },
      ],
    }),
  },
  pop: {
    duration: 420,
    style: t => ({
      transform: [
        {
          scale: t.interpolate({
            inputRange: [0, 0.3, 0.7, 1],
            outputRange: [1, 0.7, 1.35, 1],
          }),
        },
      ],
    }),
  },
  beat: {
    duration: 560,
    style: t => ({
      transform: [
        {
          scale: t.interpolate({
            inputRange: [0, 0.2, 0.4, 0.6, 1],
            outputRange: [1, 1.35, 0.95, 1.25, 1],
          }),
        },
      ],
    }),
  },
  // A phone ringing: quick shakes side to side, slightly enlarged, dying
  // away (Request a Callback's PhoneCall).
  ring: {
    duration: 800,
    style: t => ({
      transform: [
        {
          rotate: t.interpolate({
            inputRange: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1],
            outputRange: [
              '0deg',
              '-26deg',
              '26deg',
              '-24deg',
              '24deg',
              '-18deg',
              '18deg',
              '-10deg',
              '10deg',
              '0deg',
            ],
          }),
        },
        {
          scale: t.interpolate({
            inputRange: [0, 0.15, 0.85, 1],
            outputRange: [1, 1.25, 1.25, 1],
          }),
        },
      ],
    }),
  },
  unlock: {
    duration: 520,
    style: t => ({
      transform: [
        {
          rotate: t.interpolate({
            inputRange: [0, 0.1, 0.2, 0.3, 0.4, 1],
            outputRange: ['0deg', '-16deg', '14deg', '-10deg', '0deg', '0deg'],
          }),
        },
        {
          translateY: t.interpolate({
            inputRange: [0, 0.4, 0.65, 0.85, 1],
            outputRange: [0, 0, -5, 1, 0],
          }),
        },
        {
          scale: t.interpolate({
            inputRange: [0, 0.4, 0.65, 1],
            outputRange: [1, 1.1, 1.3, 1],
          }),
        },
      ],
    }),
  },
  save: {
    duration: 480,
    style: t => ({
      transform: [
        {
          translateY: t.interpolate({
            inputRange: [0, 0.25, 0.55, 0.75, 1],
            outputRange: [0, 5, -7, 2, 0],
          }),
        },
        {
          scaleY: t.interpolate({
            inputRange: [0, 0.25, 0.55, 0.75, 1],
            outputRange: [1, 0.55, 1.35, 0.9, 1],
          }),
        },
        {
          scaleX: t.interpolate({
            inputRange: [0, 0.25, 0.55, 0.75, 1],
            outputRange: [1, 1.35, 0.85, 1.06, 1],
          }),
        },
      ],
    }),
  },
  shake: {
    duration: 380,
    style: t => ({
      transform: [
        {
          rotate: t.interpolate({
            inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1],
            outputRange: ['0deg', '-28deg', '24deg', '-16deg', '8deg', '0deg'],
          }),
        },
        {
          scale: t.interpolate({
            inputRange: [0, 0.2, 0.7, 1],
            outputRange: [1, 1.3, 1.15, 1],
          }),
        },
      ],
    }),
  },
  shakeStrong: {
    duration: 420,
    style: t => ({
      transform: [
        {
          rotate: t.interpolate({
            inputRange: [0, 0.14, 0.32, 0.5, 0.68, 0.84, 1],
            outputRange: [
              '0deg',
              '-36deg',
              '32deg',
              '-24deg',
              '14deg',
              '-6deg',
              '0deg',
            ],
          }),
        },
        {
          scale: t.interpolate({
            inputRange: [0, 0.2, 0.7, 1],
            outputRange: [1, 1.4, 1.2, 1],
          }),
        },
      ],
    }),
  },
  wiggle: {
    duration: 520,
    style: t => ({
      transform: [
        {
          rotate: t.interpolate({
            inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
            outputRange: ['0deg', '-20deg', '18deg', '-12deg', '8deg', '0deg'],
          }),
        },
        {
          scale: t.interpolate({
            inputRange: [0, 0.3, 1],
            outputRange: [1, 1.15, 1],
          }),
        },
      ],
    }),
  },
};

// How long Discover waits after a card button's tap before hiding the card,
// so its animation is seen: the longest of the card buttons' (fly, pop).
export const TAP_ANIMATION_TIME = Math.max(
  TAP_ANIMATIONS.fly.duration,
  TAP_ANIMATIONS.pop.duration,
);

// Plays `name` (a TAP_ANIMATIONS key, or nothing) on the icon: `play()` on
// tap, `style` for the icon's Animated.View, `playing` while it runs. Does
// nothing with Remove animations on.
export default function useTapAnimation(name) {
  const reduceMotion = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  const running = useRef(null);
  const [playing, setPlaying] = useState(false);
  const motion = TAP_ANIMATIONS[name];

  useEffect(() => () => running.current?.stop(), []);

  const play = () => {
    if (!motion || reduceMotion) {
      return;
    }
    running.current?.stop();
    t.setValue(0);
    setPlaying(true);
    running.current = Animated.timing(t, {
      toValue: 1,
      duration: motion.duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    running.current.start(() => setPlaying(false));
  };

  return { play, playing, style: motion ? motion.style(t) : undefined };
}
