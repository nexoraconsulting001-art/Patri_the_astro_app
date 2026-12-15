import { Row, Chip } from './ui';
import { useStore } from '@/state/AppStore';

export function LanguageToggle() {
  const { state, dispatch } = useStore();
  return (
    <Row>
      <Chip label="हिंदी" testID="lang-hi" selected={state.language === 'hi'} onPress={() => dispatch({ type: 'setLanguage', language: 'hi' })} />
      <Chip label="English" testID="lang-en" selected={state.language === 'en'} onPress={() => dispatch({ type: 'setLanguage', language: 'en' })} />
    </Row>
  );
}
