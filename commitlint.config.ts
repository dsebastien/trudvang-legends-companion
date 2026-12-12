import { RuleConfigSeverity, type UserConfig } from '@commitlint/types'

const configuration: UserConfig = {
    extends: ['@commitlint/config-conventional'],
    rules: {
        'header-max-length': [RuleConfigSeverity.Warning, 'always', 100],
        'scope-case': [RuleConfigSeverity.Error, 'always', 'lowercase']
    }
}

export default configuration
