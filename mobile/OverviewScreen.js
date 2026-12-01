import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { upcomingInterviews } from './calendar.mjs';
import { InterviewRow } from './CalendarScreen';
import { Button } from './FormControls';
import { WorkspaceHeading } from './WorkspaceHeading';

const STATUSES = [
  { id: 'applied', label: 'Applied', nextStep: 'Check application progress' },
  { id: 'interviewing', label: 'Interviewing', nextStep: 'Prepare for your next interview' },
  { id: 'offer', label: 'Offer', nextStep: 'Review your offer and next steps' },
];

function Metrics({ styles, items }) {
  return (
    <View style={styles.overviewMetrics}>
      {items.map(([label, count]) => (
        <View key={label} style={styles.overviewMetric}>
          <Text style={styles.overviewCount}>{count}</Text>
          <Text style={styles.bodyText}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function NextSteps({ styles, applications, onOpen }) {
  return (
    <View style={styles.overviewSection}>
      <View style={styles.overviewSectionHeading}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Your next steps</Text>
        <Text style={styles.bodyText}>{applications.length} active</Text>
      </View>
      {applications.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.overviewCompany}>No active applications yet</Text>
          <Text style={styles.bodyText}>Add an application to start tracking your next steps.</Text>
        </View>
      ) : applications.slice(0, 4).map(application => {
        const stage = STATUSES.find(({ id }) => id === application.status);
        const company = application.company.trim() || 'Unknown company';
        return (
          <Pressable key={application._id} accessibilityRole="button" onPress={() => onOpen(application._id)} style={[styles.card, styles.overviewApplication]}>
            <View style={styles.overviewApplicationHeader}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.overviewInitial}>
                <Text style={styles.overviewCompany}>{company[0].toUpperCase()}</Text>
              </View>
              <View style={styles.column}>
                <Text style={styles.overviewCompany}>{company}</Text>
                <Text style={styles.bodyText}>{application.jobTitle}</Text>
              </View>
            </View>
            <View style={styles.overviewNextStep}>
              {stage && (
                <Text style={[styles.overviewStatus,
                  stage.id === 'interviewing' && styles.overviewInterviewing,
                  stage.id === 'offer' && styles.overviewOffer]}>
                  {stage.label}
                </Text>
              )}
              <Text style={styles.bodyText}>{stage?.nextStep ?? 'Review application'}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function OverviewScreen({ styles, colors, firstName, demo, calendar, now, applications: tracker, onOpenCalendar, onOpenApplications, onOpenApplication, onAdd }) {
  const { items: applications, loading, error: loadError, refresh } = tracker;
  const name = typeof firstName === 'string' ? firstName.trim() : '';
  const interviewing = applications?.filter(({ status }) => status === 'interviewing').length;
  const offers = applications?.filter(({ status }) => status === 'offer').length;
  const applied = applications?.filter(({ status }) => status === 'applied').length;
  const activeApplications = applications?.filter(({ status }) => status !== 'rejected');
  const upcoming = upcomingInterviews(calendar.interviews ?? [], now).slice(0, 3);

  return (
    <View style={styles.workspacePage}>
      <WorkspaceHeading styles={styles} title={name ? `Good to see you, ${name}.` : 'Good to see you.'}
        description="Here’s what’s happening with your job search." />
      {demo && <Text style={styles.bodyText}>Viewing sample applications</Text>}
      <Button styles={styles} title="+ Add application" disabled={applications === null} onPress={onAdd} />
      <Button styles={styles} title="View all applications" onPress={onOpenApplications} secondary />
      {loading && !applications && (
        <View accessibilityLiveRegion="polite" style={styles.overviewLoading}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.bodyText}>Loading applications…</Text>
        </View>
      )}
      {!!loadError && (
        <View style={styles.card}>
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{loadError}</Text>
          <Button styles={styles} title="Retry loading applications" onPress={refresh} secondary />
        </View>
      )}
      {applications && (
        <>
          <View style={styles.overviewSummary}>
            <Metrics styles={styles} items={[
              ['Applications', applications.length], ['Interviewing', interviewing], ['Offers', offers],
            ]} />
          </View>
          <NextSteps styles={styles} applications={activeApplications} onOpen={onOpenApplication} />
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Application progress</Text>
            <Metrics styles={styles} items={[['Applied', applied], ['Interviewing', interviewing], ['Offers', offers]]} />
          </View>
        </>
      )}
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Upcoming interviews</Text>
        {upcoming.length ? upcoming.map(interview => (
          <InterviewRow key={interview._id} interview={interview} styles={styles} showDate />
        )) : (
          <Text style={styles.bodyText}>
            {calendar.error ? 'Could not load interviews.' : calendar.loading ? 'Loading interviews…' : 'No upcoming interviews.'}
          </Text>
        )}
        <Button styles={styles} title="View calendar" onPress={onOpenCalendar} secondary />
      </View>
    </View>
  );
}
