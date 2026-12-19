"""End-to-end Python, NumPy, and JAX tests for `cinco_paus`."""

from __future__ import annotations

import time

import jax
import jax.numpy as jnp
import numpy as np
import pytest

import cinco_paus
from cinco_paus import (
    ACTION_COUNT,
    BOARD_CHANNELS,
    EFFECT_COUNT,
    GLOBAL_FEATURES,
    WAND_SLOT_FEATURES,
    Environment,
    VectorizedEnvironment,
)
from cinco_paus.jax_environment import BufferedVectorizedEnvironment


def _sample_legal(rng: np.random.Generator, mask: np.ndarray) -> np.ndarray:
    """Uniformly sample one legal action per environment from a boolean mask `(N, 24)`."""
    probabilities = mask.astype(np.float64)
    probabilities /= probabilities.sum(axis=1, keepdims=True)
    cumulative = np.cumsum(probabilities, axis=1)
    draws = rng.random((mask.shape[0], 1))
    return (draws < cumulative).argmax(axis=1).astype(np.int32)


@pytest.mark.parametrize("observation_mode", ["omniscient", "realistic", "belief"])
def test_vectorized_environment_shapes_determinism_and_modes(observation_mode: str) -> None:
    num_environments = 64
    environment_one = VectorizedEnvironment(
        num_environments=num_environments,
        seed=7,
        observation_mode=observation_mode,
    )
    environment_two = VectorizedEnvironment(
        num_environments=num_environments,
        seed=7,
        observation_mode=observation_mode,
    )
    assert environment_one.num_environments == num_environments
    board_one, wands_one, globals_one, mask_one = environment_one.reset(seed=7)
    board_two, wands_two, globals_two, mask_two = environment_two.reset(seed=7)

    assert board_one.shape == (num_environments, 5, 5, BOARD_CHANNELS) and board_one.dtype == np.float32
    assert wands_one.shape == (num_environments, 5, 5, WAND_SLOT_FEATURES) and wands_one.dtype == np.float32
    assert globals_one.shape == (num_environments, GLOBAL_FEATURES) and globals_one.dtype == np.float32
    assert mask_one.shape == (num_environments, ACTION_COUNT) and mask_one.dtype == np.bool_
    assert np.array_equal(board_one, board_two)
    assert np.array_equal(wands_one, wands_two)
    assert np.array_equal(globals_one, globals_two)
    assert np.array_equal(mask_one, mask_two)
    assert np.all(mask_one.any(axis=1))

    if observation_mode == "belief":
        # Every slot's 50-way distribution must sum to 1.0.
        sums = wands_one[..., :EFFECT_COUNT].sum(axis=-1)
        assert np.allclose(sums, 1.0, atol=1e-4)
    elif observation_mode == "realistic":
        # Fresh game has 0 revealed slots, so all hidden slot vectors are 0.
        assert np.all(wands_one[..., :EFFECT_COUNT] == 0.0)
        assert np.all(wands_one[..., EFFECT_COUNT] == 0.0)
    else:
        # Omniscient has exact one-hot vectors even when the revealed flag is 0.
        assert np.allclose(wands_one[..., :EFFECT_COUNT].sum(axis=-1), 1.0)
        assert np.all(wands_one[..., EFFECT_COUNT] == 0.0)

    rng = np.random.default_rng(123)
    dones_seen = 0
    for _ in range(80):
        actions = _sample_legal(rng, mask_one)
        board_one, wands_one, globals_one, mask_one, reward_one, done_one, truncated_one, info_one = (
            environment_one.step(actions)
        )
        board_two, wands_two, globals_two, mask_two, reward_two, done_two, truncated_two, info_two = (
            environment_two.step(actions)
        )
        assert np.array_equal(board_one, board_two)
        assert np.array_equal(wands_one, wands_two)
        assert np.array_equal(globals_one, globals_two)
        assert np.array_equal(mask_one, mask_two)
        assert np.array_equal(reward_one, reward_two)
        assert np.array_equal(done_one, done_two)
        assert np.array_equal(truncated_one, truncated_two)
        assert np.array_equal(info_one["episode_score"], info_two["episode_score"])
        assert np.all(np.isfinite(board_one))
        assert np.all(np.isfinite(wands_one))
        assert np.all(np.isfinite(globals_one))
        assert np.all(mask_one.any(axis=1))
        dones_seen += int(done_one.sum())

    assert dones_seen > 0


def test_buffered_step_into_matches_vectorized_environment_and_asymmetric_observe() -> None:
    num_environments = 32
    reference = VectorizedEnvironment(
        num_environments=num_environments,
        seed=99,
        observation_mode="belief",
    )
    buffered = BufferedVectorizedEnvironment(
        num_environments=num_environments,
        seed=99,
        observation_mode="belief",
    )
    board_initial, wands_initial, globals_initial, mask_initial = reference.reset(seed=99)
    batch = buffered.reset(seed=99)
    assert np.array_equal(board_initial, batch.board)
    assert np.array_equal(wands_initial, batch.wands)
    assert np.array_equal(globals_initial, batch.globals)
    assert np.array_equal(mask_initial, batch.action_mask)

    rng = np.random.default_rng(999)
    for _ in range(40):
        actions = _sample_legal(rng, batch.action_mask)
        (
            reference_board,
            reference_wands,
            reference_globals,
            reference_mask,
            reference_reward,
            reference_done,
            reference_truncated,
            reference_info,
        ) = reference.step(actions)
        batch = buffered.step(actions)
        assert np.array_equal(reference_board, batch.board)
        assert np.array_equal(reference_wands, batch.wands)
        assert np.array_equal(reference_globals, batch.globals)
        assert np.array_equal(reference_mask, batch.action_mask)
        assert np.array_equal(reference_reward, batch.reward)
        assert np.array_equal(reference_done, batch.done)
        assert np.array_equal(reference_truncated, batch.truncated)
        assert np.array_equal(reference_info["episode_score"], batch.episode_score)

    # Asymmetric actor-critic: observe omniscient state alongside belief state.
    _, wands_omniscient, _, _ = buffered.observe("omniscient")
    _, wands_realistic, _, _ = buffered.observe("realistic")
    assert np.allclose(wands_omniscient[..., :EFFECT_COUNT].sum(axis=-1), 1.0)
    # Revealed flags must match across all views.
    assert np.array_equal(wands_omniscient[..., EFFECT_COUNT], batch.wands[..., EFFECT_COUNT])
    assert np.array_equal(wands_realistic[..., EFFECT_COUNT], batch.wands[..., EFFECT_COUNT])


def test_environment_trace_board_and_beliefs() -> None:
    environment = Environment(seed=42, observation_mode="belief")
    rendered_board = environment.render_board()
    assert "Zone 1/5" in rendered_board
    assert "@" in rendered_board

    legal = environment.legal_actions()
    assert len(legal) > 0
    cast_actions = [action for action in legal if action >= 4]
    assert len(cast_actions) > 0

    events, executed = environment.step_with_trace(cast_actions[0])
    assert executed
    cast_events = [event for event in events if event["type"] == "wand_cast"]
    assert len(cast_events) == 1
    assert "direction" in cast_events[0]
    assert "beam_length" in cast_events[0]

    beliefs = environment.slot_beliefs()
    assert beliefs.shape == (5, 5, EFFECT_COUNT)
    assert np.allclose(beliefs.sum(axis=-1), 1.0, atol=1e-4)

    summary = environment.summary()
    assert summary["zone"] == 0
    assert 0 <= summary["health"] <= 5
    assert len(summary["wizard_position"]) == 2
    assert len(summary["wands"]) == 5
    # Verify true effects always have positive posterior support.
    for wand_index, wand_data in enumerate(summary["wands"]):
        for slot_index, (effect_id, _revealed) in enumerate(wand_data["slots"]):
            assert beliefs[wand_index, slot_index, effect_id] > 0.0


def test_jax_jit_rollout_and_gradient_smoke() -> None:
    """End-to-end JAX JIT policy forward pass, masked sampling, and gradient step."""
    num_environments = 128
    environment = BufferedVectorizedEnvironment(
        num_environments=num_environments,
        seed=2026,
        observation_mode="belief",
    )
    batch = environment.reset(seed=2026)

    input_features = 5 * 5 * BOARD_CHANNELS + 5 * 5 * WAND_SLOT_FEATURES + GLOBAL_FEATURES
    hidden_width = 64
    key = jax.random.key(0)
    key_layer_one, key_layer_two, key_rollout = jax.random.split(key, 3)
    parameters = {
        "weights_one": jax.random.normal(key_layer_one, (input_features, hidden_width)) * 0.02,
        "bias_one": jnp.zeros((hidden_width,)),
        "weights_two": jax.random.normal(key_layer_two, (hidden_width, ACTION_COUNT)) * 0.02,
        "bias_two": jnp.zeros((ACTION_COUNT,)),
    }

    def forward_logits(
        weights: dict[str, jax.Array],
        board: jax.Array,
        wands: jax.Array,
        globals_array: jax.Array,
    ) -> jax.Array:
        features = jnp.concatenate(
            [
                board.reshape((board.shape[0], -1)),
                wands.reshape((wands.shape[0], -1)),
                globals_array,
            ],
            axis=-1,
        )
        hidden = jax.nn.relu(features @ weights["weights_one"] + weights["bias_one"])
        return hidden @ weights["weights_two"] + weights["bias_two"]

    @jax.jit
    def policy_step(
        weights: dict[str, jax.Array],
        board: jax.Array,
        wands: jax.Array,
        globals_array: jax.Array,
        mask: jax.Array,
        rng_key: jax.Array,
    ) -> tuple[jax.Array, jax.Array]:
        logits = forward_logits(weights, board, wands, globals_array)
        masked_logits = jnp.where(mask, logits, -1e9)
        rng_key, subkey = jax.random.split(rng_key)
        actions = jax.random.categorical(subkey, masked_logits, axis=-1).astype(jnp.int32)
        return actions, rng_key

    total_reward = 0.0
    rng_key = key_rollout
    last_observation = None
    last_actions = None
    for _ in range(32):
        board_jax = jnp.asarray(batch.board)
        wands_jax = jnp.asarray(batch.wands)
        globals_jax = jnp.asarray(batch.globals)
        mask_jax = jnp.asarray(batch.action_mask)
        actions_jax, rng_key = policy_step(
            parameters,
            board_jax,
            wands_jax,
            globals_jax,
            mask_jax,
            rng_key,
        )
        actions_numpy = np.asarray(actions_jax)
        # Verify every sampled action is strictly legal.
        assert np.all(batch.action_mask[np.arange(num_environments), actions_numpy])
        last_observation = (board_jax, wands_jax, globals_jax, mask_jax)
        last_actions = actions_jax
        batch = environment.step(actions_numpy)
        total_reward += float(batch.reward.sum())

    assert last_observation is not None and last_actions is not None

    def loss_function(weights: dict[str, jax.Array]) -> jax.Array:
        board_jax, wands_jax, globals_jax, mask_jax = last_observation
        logits = jnp.where(mask_jax, forward_logits(weights, board_jax, wands_jax, globals_jax), -1e9)
        log_probabilities = jax.nn.log_softmax(logits, axis=-1)
        chosen = log_probabilities[jnp.arange(num_environments), last_actions]
        return -jnp.mean(chosen)

    loss, gradients = jax.value_and_grad(loss_function)(parameters)
    assert jnp.isfinite(loss)
    for gradient in gradients.values():
        assert jnp.all(jnp.isfinite(gradient))
    assert len(cinco_paus.ACTION_NAMES) == ACTION_COUNT
    assert total_reward >= 0.0
    _ = time.perf_counter()
