import { Row, Chip } from './ui';
import { useStore } from '@/state/AppStore';

export function ProfileSwitcher() {
  const { state, dispatch } = useStore();
  if (state.profiles.length < 2) return null;
  return (
    <Row style={{ marginBottom: 12 }}>
      {state.profiles.map((p) => (
        <Chip key={p.id} label={p.name} testID={`profile-chip-${p.name}`} selected={p.id === state.activeProfileId} onPress={() => dispatch({ type: 'switchProfile', id: p.id })} />
      ))}
    </Row>
  );
}
