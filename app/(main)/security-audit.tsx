import { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import {
  Text,
  Card,
  useTheme,
  Button,
  List,
  Chip,
  ProgressBar,
  Divider,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { runQuickAudit, runPasswordAudit } from '@/services/audit';
import type { PasswordAuditResult, PasswordAuditItem, ReusedPasswordGroup } from '@/types';

type AuditWithBreaches = PasswordAuditResult;
type AuditWithoutBreaches = Omit<PasswordAuditResult, 'breachedPasswords'>;

export default function SecurityAuditScreen() {
  const theme = useTheme();
  const [audit, setAudit] = useState<AuditWithBreaches | AuditWithoutBreaches | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isFullAudit, setIsFullAudit] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  const loadAudit = async (full: boolean = false) => {
    setIsLoading(true);
    try {
      if (full) {
        const result = await runPasswordAudit();
        setAudit(result);
        setIsFullAudit(true);
      } else {
        const result = await runQuickAudit();
        setAudit(result);
        setIsFullAudit(false);
      }
    } catch (error) {
      console.error('Audit failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAudit(false);
  }, []);

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#22c55e';
    if (score >= 60) return '#eab308';
    if (score >= 40) return '#f97316';
    return '#ef4444';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Fair';
    return 'Needs Attention';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return '#ef4444';
      case 'high':
        return '#f97316';
      case 'medium':
        return '#eab308';
      case 'low':
        return '#22c55e';
      default:
        return theme.colors.onSurfaceVariant;
    }
  };

  const renderIssueItem = (item: PasswordAuditItem) => (
    <List.Item
      key={item.id}
      title={item.title}
      description={item.issue}
      left={(props) => (
        <View
          style={[
            styles.severityDot,
            { backgroundColor: getSeverityColor(item.severity) },
          ]}
        />
      )}
      right={(props) => (
        <Chip compact textStyle={{ fontSize: 10 }}>
          {item.severity}
        </Chip>
      )}
      onPress={() => router.push(`/(main)/password/${item.id}`)}
      style={styles.issueItem}
    />
  );

  const renderReusedGroup = (group: ReusedPasswordGroup, index: number) => (
    <View key={index} style={styles.reusedGroup}>
      <Text
        variant="labelMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: 8 }}
      >
        Used {group.count} times:
      </Text>
      {group.passwords.map((pwd) => (
        <Chip
          key={pwd.id}
          style={styles.reusedChip}
          onPress={() => router.push(`/(main)/password/${pwd.id}`)}
          compact
        >
          {pwd.title}
        </Chip>
      ))}
    </View>
  );

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  if (!audit) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.colors.background }]}
        edges={['top']}
      >
        <View style={styles.loadingContainer}>
          <MaterialCommunityIcons
            name="shield-search"
            size={64}
            color={theme.colors.primary}
          />
          <Text variant="titleMedium" style={{ marginTop: 16 }}>
            Analyzing your passwords...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const breachedPasswords = 'breachedPasswords' in audit ? audit.breachedPasswords : [];
  const totalIssues =
    audit.weakPasswords.length +
    audit.reusedPasswords.reduce((sum, g) => sum + g.count - 1, 0) +
    audit.expiringPasswords.length +
    breachedPasswords.length;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      edges={['top']}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={theme.colors.onBackground}
            onPress={() => router.back()}
          />
        </View>
        <Text
          variant="titleLarge"
          style={[styles.title, { color: theme.colors.onBackground }]}
        >
          Security Audit
        </Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={() => loadAudit(isFullAudit)} />
        }
      >
        {/* Score Card */}
        <Card style={styles.scoreCard} mode="elevated">
          <Card.Content style={styles.scoreContent}>
            <View style={styles.scoreCircle}>
              <Text
                variant="displaySmall"
                style={[styles.scoreNumber, { color: getScoreColor(audit.auditScore) }]}
              >
                {audit.auditScore}
              </Text>
              <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                / 100
              </Text>
            </View>
            <Text
              variant="titleMedium"
              style={[styles.scoreLabel, { color: getScoreColor(audit.auditScore) }]}
            >
              {getScoreLabel(audit.auditScore)}
            </Text>
            <Text
              variant="bodySmall"
              style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}
            >
              {audit.totalPasswords} passwords analyzed
              {totalIssues > 0 ? ` • ${totalIssues} issues found` : ''}
            </Text>
          </Card.Content>
        </Card>

        {/* Quick Stats */}
        <View style={styles.statsRow}>
          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <MaterialCommunityIcons
                name="shield-alert"
                size={24}
                color={audit.weakPasswords.length > 0 ? '#f97316' : '#22c55e'}
              />
              <Text variant="headlineSmall">{audit.weakPasswords.length}</Text>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Weak
              </Text>
            </Card.Content>
          </Card>

          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <MaterialCommunityIcons
                name="content-copy"
                size={24}
                color={audit.reusedPasswords.length > 0 ? '#eab308' : '#22c55e'}
              />
              <Text variant="headlineSmall">{audit.reusedPasswords.length}</Text>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Reused
              </Text>
            </Card.Content>
          </Card>

          <Card style={styles.statCard}>
            <Card.Content style={styles.statContent}>
              <MaterialCommunityIcons
                name="clock-alert"
                size={24}
                color={audit.expiringPasswords.length > 0 ? '#eab308' : '#22c55e'}
              />
              <Text variant="headlineSmall">{audit.expiringPasswords.length}</Text>
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Expiring
              </Text>
            </Card.Content>
          </Card>

          {isFullAudit && (
            <Card style={styles.statCard}>
              <Card.Content style={styles.statContent}>
                <MaterialCommunityIcons
                  name="leak"
                  size={24}
                  color={breachedPasswords.length > 0 ? '#ef4444' : '#22c55e'}
                />
                <Text variant="headlineSmall">{breachedPasswords.length}</Text>
                <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                  Breached
                </Text>
              </Card.Content>
            </Card>
          )}
        </View>

        {!isFullAudit && (
          <Button
            mode="outlined"
            onPress={() => loadAudit(true)}
            loading={isLoading}
            style={styles.fullAuditButton}
            icon="shield-search"
          >
            Run Full Audit (with breach check)
          </Button>
        )}

        <Divider style={styles.divider} />

        {/* Weak Passwords */}
        {audit.weakPasswords.length > 0 && (
          <List.Accordion
            title={`Weak Passwords (${audit.weakPasswords.length})`}
            left={(props) => <List.Icon {...props} icon="shield-alert" color="#f97316" />}
            expanded={expandedSection === 'weak'}
            onPress={() => toggleSection('weak')}
          >
            {audit.weakPasswords.map(renderIssueItem)}
          </List.Accordion>
        )}

        {/* Reused Passwords */}
        {audit.reusedPasswords.length > 0 && (
          <List.Accordion
            title={`Reused Passwords (${audit.reusedPasswords.length} groups)`}
            left={(props) => <List.Icon {...props} icon="content-copy" color="#eab308" />}
            expanded={expandedSection === 'reused'}
            onPress={() => toggleSection('reused')}
          >
            <View style={styles.reusedContainer}>
              {audit.reusedPasswords.map(renderReusedGroup)}
            </View>
          </List.Accordion>
        )}

        {/* Expiring Passwords */}
        {audit.expiringPasswords.length > 0 && (
          <List.Accordion
            title={`Expiring Passwords (${audit.expiringPasswords.length})`}
            left={(props) => <List.Icon {...props} icon="clock-alert" color="#eab308" />}
            expanded={expandedSection === 'expiring'}
            onPress={() => toggleSection('expiring')}
          >
            {audit.expiringPasswords.map(renderIssueItem)}
          </List.Accordion>
        )}

        {/* Breached Passwords */}
        {isFullAudit && breachedPasswords.length > 0 && (
          <List.Accordion
            title={`Breached Passwords (${breachedPasswords.length})`}
            left={(props) => <List.Icon {...props} icon="leak" color="#ef4444" />}
            expanded={expandedSection === 'breached'}
            onPress={() => toggleSection('breached')}
          >
            {breachedPasswords.map(renderIssueItem)}
          </List.Accordion>
        )}

        {/* Old Passwords */}
        {audit.oldPasswords.length > 0 && (
          <List.Accordion
            title={`Old Passwords (${audit.oldPasswords.length})`}
            left={(props) => <List.Icon {...props} icon="clock-outline" color="#6b7280" />}
            expanded={expandedSection === 'old'}
            onPress={() => toggleSection('old')}
          >
            {audit.oldPasswords.map(renderIssueItem)}
          </List.Accordion>
        )}

        {totalIssues === 0 && (
          <View style={styles.allGoodContainer}>
            <MaterialCommunityIcons
              name="shield-check"
              size={64}
              color="#22c55e"
            />
            <Text variant="titleMedium" style={styles.allGoodTitle}>
              All Clear!
            </Text>
            <Text
              variant="bodyMedium"
              style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}
            >
              No security issues found. Keep up the good work!
            </Text>
          </View>
        )}

        <Text
          variant="labelSmall"
          style={[styles.lastAudit, { color: theme.colors.onSurfaceVariant }]}
        >
          Last audit: {new Date(audit.lastAuditDate).toLocaleString()}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerLeft: {
    width: 40,
  },
  headerRight: {
    width: 40,
  },
  title: {
    fontWeight: '600',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreCard: {
    marginBottom: 16,
  },
  scoreContent: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  scoreCircle: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreNumber: {
    fontWeight: 'bold',
  },
  scoreLabel: {
    marginTop: 8,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: 80,
  },
  statContent: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  fullAuditButton: {
    marginBottom: 16,
  },
  divider: {
    marginVertical: 8,
  },
  issueItem: {
    paddingLeft: 16,
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 8,
    marginLeft: 16,
  },
  reusedContainer: {
    padding: 16,
  },
  reusedGroup: {
    marginBottom: 16,
  },
  reusedChip: {
    marginRight: 8,
    marginBottom: 4,
  },
  allGoodContainer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  allGoodTitle: {
    marginTop: 16,
    marginBottom: 8,
    color: '#22c55e',
    fontWeight: '600',
  },
  lastAudit: {
    textAlign: 'center',
    marginTop: 24,
  },
});
