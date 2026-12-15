// The only CSS classes a catalog sketch may use (architectuur §2.4, R15). The app stylesheet
// defines them, so sketches need no style attribute or <style> element under the CSP (§4.2).
// The symbol file of step 9 (C2) may extend this list; every class added here needs a rule in
// src/ui/sketch.css.
export const SKETCH_CLASSES: readonly string[] = [
  'field', // grass area
  'field-line', // outline and marked lines
  'zone-line', // dashed inner lines
  'cone', // hoedje
  'ball',
  'goal', // mini-doeltje
  'team-a', // circle, letter A (K05)
  'team-b', // square, letter B (K05)
  'child', // child without team
  'tagger', // diamond (tikker)
  'trainer',
  'run', // looplijn
  'pass',
  'dribble',
  'arrow-head',
  'label', // measure label
  'label-inverse', // text on a filled symbol
  'paper', // white card behind the field
];
