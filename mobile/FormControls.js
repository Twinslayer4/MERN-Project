import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

export function Button({
  styles, title, onPress, secondary, danger, disabled, accessibilityLabel, expanded, style, labelStyle,
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled), expanded }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        styles.button, (secondary || danger) && styles.outline, danger && styles.dangerOutline,
        style, (pressed || disabled) && styles.busy,
      ]}>
      <Text style={[styles.buttonLabel, secondary && styles.outlineLabel, danger && styles.dangerLabel, labelStyle]}>{title}</Text>
    </Pressable>
  );
}

export function Choices({ styles, label, options, value, onChange, disabled }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.overviewChoices}>
    {options.map(([id, title]) => <Pressable key={id} accessibilityRole="radio" disabled={disabled}
      accessibilityState={{ checked: id === value, disabled: Boolean(disabled) }} onPress={() => onChange(id)}
      style={[styles.overviewChoice, id === value && styles.overviewChoiceSelected]}>
      <Text style={styles.overviewChoiceLabel}>{title}</Text>
    </Pressable>)}
  </View>;
}

export function Field({ colors, styles, label, password, inputStyle, ...props }) {
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={password && styles.password}>
        <TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.muted}
          secureTextEntry={password && !showPassword}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[styles.input, focused && styles.focused, password && styles.passwordInput, inputStyle]} />
        {password && (
          <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword(!showPassword)} style={styles.passwordToggle}>
            <Text style={styles.link}>{showPassword ? 'Hide' : 'Show'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
