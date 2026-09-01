<?php
/**
 * Published UI copy stored in WordPress options (no database tables).
 *
 * @package Pezi_Configurator
 */

if (! defined('ABSPATH')) {
    exit;
}

final class Pezi_Configurator_Copy
{
    const MAX_KEYS_PER_LANGUAGE = 500;
    const MAX_VALUE_LENGTH      = 2000;
    const MAX_KEY_LENGTH        = 120;

    /**
     * @return array{version:int,updated_at:string,updated_by:string,languages:array<string,array<string,string>>}
     */
    public static function bundle()
    {
        $stored = Pezi_Configurator_Settings::get('copy_bundle', array());
        if (! is_array($stored)) {
            $stored = array();
        }
        $languages = isset($stored['languages']) && is_array($stored['languages']) ? $stored['languages'] : array();
        $clean     = array();
        foreach ($languages as $lang => $entries) {
            if (! is_string($lang) || ! is_array($entries)) {
                continue;
            }
            $sanitized = self::sanitize_overrides($entries);
            if ($sanitized) {
                $clean[ sanitize_key($lang) ] = $sanitized;
            }
        }
        return array(
            'version'    => isset($stored['version']) ? max(0, absint($stored['version'])) : 0,
            'updated_at' => isset($stored['updated_at']) ? sanitize_text_field((string) $stored['updated_at']) : '',
            'updated_by' => isset($stored['updated_by']) ? sanitize_text_field((string) $stored['updated_by']) : '',
            'languages'  => $clean,
        );
    }

    /**
     * @param string               $language Language code.
     * @param array<string,string> $overrides Flat copy map.
     * @param int|null             $expected_version Optimistic concurrency guard.
     * @return array|WP_Error
     */
    public static function publish_language($language, $overrides, $expected_version = null)
    {
        $language = sanitize_key((string) $language);
        if ($language === '') {
            return new WP_Error('pezi_copy_language', __('Missing language.', 'pezi-configurator'), array('status' => 400));
        }

        $clean = self::sanitize_overrides($overrides);
        if (is_wp_error($clean)) {
            return $clean;
        }

        $bundle = self::bundle();
        if ($expected_version !== null && absint($expected_version) !== absint($bundle['version'])) {
            return new WP_Error(
                'pezi_copy_conflict',
                __('Copy was updated elsewhere. Refresh and try again.', 'pezi-configurator'),
                array('status' => 409, 'current' => $bundle)
            );
        }

        $bundle['languages'][ $language ] = $clean;
        $bundle['version']                = absint($bundle['version']) + 1;
        $bundle['updated_at']             = gmdate('c');
        $bundle['updated_by']             = 'studio';

        Pezi_Configurator_Settings::update_copy_bundle($bundle);

        return array(
            'ok'       => true,
            'version'  => $bundle['version'],
            'updatedAt'=> $bundle['updated_at'],
            'language' => $language,
            'count'    => count($clean),
        );
    }

    /**
     * @param string|null $language When null, clears all languages.
     * @param int|null    $expected_version Optimistic concurrency guard.
     * @return array|WP_Error
     */
    public static function revert($language = null, $expected_version = null)
    {
        $bundle = self::bundle();
        if ($expected_version !== null && absint($expected_version) !== absint($bundle['version'])) {
            return new WP_Error(
                'pezi_copy_conflict',
                __('Copy was updated elsewhere. Refresh and try again.', 'pezi-configurator'),
                array('status' => 409, 'current' => $bundle)
            );
        }

        if ($language === null || $language === '') {
            $bundle['languages'] = array();
        } else {
            unset($bundle['languages'][ sanitize_key($language) ]);
        }

        $bundle['version']    = absint($bundle['version']) + 1;
        $bundle['updated_at'] = gmdate('c');
        $bundle['updated_by'] = 'studio';

        Pezi_Configurator_Settings::update_copy_bundle($bundle);

        return array(
            'ok'        => true,
            'version'   => $bundle['version'],
            'updatedAt' => $bundle['updated_at'],
            'language'  => $language,
        );
    }

    /**
     * @param mixed $overrides Raw overrides map.
     * @return array<string,string>|WP_Error
     */
    public static function sanitize_overrides($overrides)
    {
        if (! is_array($overrides)) {
            return new WP_Error('pezi_copy_invalid', __('Invalid copy payload.', 'pezi-configurator'), array('status' => 400));
        }

        $clean = array();
        foreach ($overrides as $path => $value) {
            if (! is_string($path) || ! is_string($value)) {
                continue;
            }
            $path = trim($path);
            if ($path === '' || strlen($path) > self::MAX_KEY_LENGTH) {
                continue;
            }
            if (! preg_match('/^[a-zA-Z0-9_.-]+$/', $path)) {
                continue;
            }
            $value = wp_strip_all_tags($value);
            if (strlen($value) > self::MAX_VALUE_LENGTH) {
                $value = mb_substr($value, 0, self::MAX_VALUE_LENGTH);
            }
            $clean[ $path ] = $value;
            if (count($clean) >= self::MAX_KEYS_PER_LANGUAGE) {
                break;
            }
        }

        return $clean;
    }
}
