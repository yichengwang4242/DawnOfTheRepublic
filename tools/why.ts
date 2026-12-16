import { loadScenario } from './nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
const sc = loadScenario();
const strat = (process.argv[2] || 'passive') as any;
const cause: { [k: string]: number } = {};
for (let i = 1; i <= 40; i++) {
    const gm = GameManager.newGame(sc, i);
    gm.debug.setBotSeed(i);
    let lastWarn = '';
    while (gm.state.phase === 'playing') {
        gm.debug.skipTurn(strat);
        if (gm.state.warnings.length) lastWarn = gm.state.warnings.map(w => w.id + '(' + w.level[0] + w.counter + ')').join(',');
    }
    const counters = Object.keys(gm.state.crisisCounters).filter(k => gm.state.crisisCounters[k] > 0).join(',');
    const key = gm.state.ending!.id + ' <- ' + (counters || (gm.state.ending!.early ? 'event' : 'end'));
    cause[key] = (cause[key] || 0) + 1;
    if (i <= 3) {
        const c = gm.state.country;
        console.log(i, gm.state.ending!.id, 'T' + gm.state.turn, 'leg', c.legitimacy.toFixed(0), 'parl', c.parliamentSupport.toFixed(0), 'stab', c.stability.toFixed(0), 'π', c.inflation.toFixed(1), 'lastWarn', lastWarn);
        console.log('   legit drivers', JSON.stringify(gm.state.drivers['state.legitimacy'].components.map(x => x.label + ':' + x.value.toFixed(1))));
        console.log('   factions', Object.keys(gm.state.factions).map(k => k + gm.state.factions[k].support.toFixed(0)).join(' '));
    }
}
console.log(cause);
