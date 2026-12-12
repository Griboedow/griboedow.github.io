import {simulate} from './chua-integrator.js';
import {equilibria} from './chua-equilibria.js';

self.onmessage = ({data}) => {
  try {
    const fixed = equilibria(data);
    self.postMessage({fixed, result:simulate(data)});
  } catch (e) {
    self.postMessage({error:e.message});
  }
};
