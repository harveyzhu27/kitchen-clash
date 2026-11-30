const test = require('node:test');
const assert = require('node:assert/strict');
const { Game } = require('../game_logic');

test('either chef can finish after reaching the target, while play continues until they choose to', () => {
    const game = new Game('finish-test', [
        { username: 'chef1', name: 'Chef One' },
        { username: 'chef2', name: 'Chef Two' }
    ]);

    assert.equal(game.finishShift('chef1'), false);
    assert.equal(game.over, false);
    game.teamScore = game.target;
    game.update(1);
    assert.equal(game.over, false);
    assert.equal(game.finishShift('stranger'), false);
    assert.equal(game.finishShift('chef2'), true);
    assert.equal(game.over, true);
    assert.equal(game.results().win, true);
    assert.equal(game.finishShift('chef1'), false);
});
