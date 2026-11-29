const test = require('node:test');
const assert = require('node:assert/strict');
const { Game } = require('../game_logic');

function setup() {
    const game = new Game('test', [
        { username: 'chef1', name: 'Chef 1' },
        { username: 'chef2', name: 'Chef 2' }
    ]);
    return { game, chef: game.player('chef1') };
}

function face(chef, row, col, direction) {
    chef.x = (col + 0.5) * 48;
    chef.y = (row + 0.5) * 48;
    chef.facing = direction;
}

function lastWarning(game) {
    return game.messages.at(-1)?.text;
}

test('raw lettuce at its crate cannot go onto a burger plate', () => {
    const { game, chef } = setup();
    face(chef, 1, 5, { x: 0, y: -1 });
    chef.holding = { kind: 'plate', contents: ['bread', 'meat:cooked'] };

    game.interact('chef1');

    assert.deepEqual(chef.holding.contents, ['bread', 'meat:cooked']);
    assert.match(lastWarning(game), /chop lettuce/i);
});

test('raw lettuce on a counter cannot go onto a burger plate', () => {
    const { game, chef } = setup();
    face(chef, 3, 1, { x: -1, y: 0 });
    chef.holding = { kind: 'ing', type: 'lettuce', state: 'raw' };
    game.tiles['3,0'] = { kind: 'plate', contents: ['bread', 'meat:cooked'] };

    game.interact('chef1');

    assert.equal(chef.holding.type, 'lettuce');
    assert.deepEqual(game.tiles['3,0'].contents, ['bread', 'meat:cooked']);
    assert.match(lastWarning(game), /chop lettuce/i);
});

test('chopped lettuce finishes a deluxe burger', () => {
    const { game, chef } = setup();
    face(chef, 3, 1, { x: -1, y: 0 });
    chef.holding = { kind: 'ing', type: 'lettuce', state: 'chopped' };
    game.tiles['3,0'] = { kind: 'plate', contents: ['bread', 'meat:cooked'] };

    game.interact('chef1');

    assert.equal(chef.holding, null);
    assert.deepEqual(game.tiles['3,0'].contents, ['bread', 'meat:cooked', 'lettuce:chopped']);
});

for (const [state, expected] of [
    ['raw', /chop and cook meat/i],
    ['chopped', /cook meat/i],
    ['burnt', /burnt meat/i]
]) {
    test(`${state} meat cannot go onto a burger plate`, () => {
        const { game, chef } = setup();
        face(chef, 3, 1, { x: -1, y: 0 });
        chef.holding = { kind: 'ing', type: 'meat', state };
        game.tiles['3,0'] = { kind: 'plate', contents: ['bread'] };

        game.interact('chef1');

        assert.deepEqual(game.tiles['3,0'].contents, ['bread']);
        assert.match(lastWarning(game), expected);
    });
}

for (const [holding, expected] of [
    [null, /plate/i],
    [{ kind: 'ing', type: 'meat', state: 'cooked' }, /plate/i],
    [{ kind: 'plate', contents: [] }, /add ingredients/i]
]) {
    test('serving window explains why a dish cannot be served', () => {
        const { game, chef } = setup();
        face(chef, 7, 9, { x: 0, y: 1 });
        chef.holding = holding;

        game.interact('chef1');

        assert.match(lastWarning(game), expected);
    });
}

test('plating a duplicate ingredient warns without awarding points', () => {
    const { game, chef } = setup();
    face(chef, 1, 1, { x: 0, y: -1 });
    chef.holding = { kind: 'plate', contents: ['bread'] };

    game.interact('chef1');

    assert.deepEqual(chef.holding.contents, ['bread']);
    assert.equal(chef.stats.plated, 0);
    assert.match(lastWarning(game), /already has bread/i);
});

test('plate cannot be left on a chopping board', () => {
    const { game, chef } = setup();
    face(chef, 2, 1, { x: -1, y: 0 });
    chef.holding = { kind: 'plate', contents: ['bread'] };

    game.interact('chef1');

    assert.deepEqual(chef.holding.contents, ['bread']);
    assert.match(lastWarning(game), /chopping board/i);
});

test('chopping without an ingredient explains what to do', () => {
    const { game, chef } = setup();
    face(chef, 2, 1, { x: -1, y: 0 });

    game.chop('chef1');

    assert.match(lastWarning(game), /put raw meat or lettuce/i);
});

test('only chopped meat can go on the stove', () => {
    const { game, chef } = setup();
    face(chef, 2, 11, { x: 1, y: 0 });
    chef.holding = { kind: 'ing', type: 'meat', state: 'burnt' };

    game.interact('chef1');

    assert.equal(game.tiles['2,12'], undefined);
    assert.match(lastWarning(game), /only chopped meat/i);
});

test('a plated deluxe burger can still be served', () => {
    const { game, chef } = setup();
    face(chef, 7, 9, { x: 0, y: 1 });
    chef.holding = { kind: 'plate', contents: ['bread', 'lettuce:chopped', 'meat:cooked'] };
    game.orders = [{ id: 1, name: 'Deluxe Burger', timeLeft: 30, total: 60 }];

    game.interact('chef1');

    assert.equal(chef.holding, null);
    assert.equal(chef.stats.served, 1);
});
