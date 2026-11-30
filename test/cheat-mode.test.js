const test = require('node:test');
const assert = require('node:assert/strict');
const { Game } = require('../game_logic');

test('cheat mode gives both chefs instant chopping and cooking', () => {
    const game = new Game('test', [
        { username: 'chef1', name: 'Chef One' },
        { username: 'chef2', name: 'Chef Two' }
    ]);
    const second = game.player('chef2');

    game.toggleCheat('chef1');
    assert.equal(game.player('chef1').cheat, true);
    assert.equal(second.cheat, true);

    second.x = 1.5 * game.TILE;
    second.y = 2.5 * game.TILE;
    second.facing = { x: -1, y: 0 };
    game.tiles['2,0'] = { kind: 'ing', type: 'meat', state: 'raw', progress: 0 };
    game.chop('chef2');
    assert.equal(game.tiles['2,0'].state, 'chopped');

    game.tiles['2,12'] = { kind: 'ing', type: 'meat', state: 'chopped', progress: 0, cookOwner: 'chef2' };
    game.update(0.05);
    assert.equal(game.tiles['2,12'].state, 'cooked');

    game.toggleCheat('chef2');
    assert.equal(game.player('chef1').cheat, false);
    assert.equal(second.cheat, false);
});
