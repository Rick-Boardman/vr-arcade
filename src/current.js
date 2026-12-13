// Along-channel distance increases downstream. Cross-channel position is -1..1.
// Two independently advected bands avoid stretching a single noise field over time.
export const currentGLSL = `
float arcadeCurrent(float downstream, float across, float seconds) {
  float bank = smoothstep(0.46, 0.96, abs(across));
  float lane = across * 13.0 + 0.55 * sin(downstream * 1.2 + across * 4.0);
  float fast = downstream - seconds;
  float slow = downstream - seconds * 0.58;
  float a = sin(3.9 * fast + sin(lane * 1.6)) + sin(2.7 * fast + lane * 1.3);
  float b = sin(5.3 * slow - lane) + sin(3.8 * slow + sin(lane * 2.2));
  float crest = mix(a, b, bank) + 0.36 * sin(lane * 4.0 + slow);
  return smoothstep(1.18, 2.25, crest) * (1.0 - smoothstep(0.94, 1.0, abs(across)));
}
`;

// Foam accumulates on shallow shelves, broken up by the local wave field.
export const shorelineGLSL = `
float arcadeShoreline(float depth, float wave, float seconds) {
  float edge = depth - .032 * sin(2.1 * seconds + wave * 6.28);
  float wet = smoothstep(.0,.036,depth) * (1.0-smoothstep(.035,.22,edge));
  return wet * smoothstep(.36,.78,wave);
}
`;
