<?php
declare(strict_types=1);

// These files are loaded by app/bootstrap.php; refuse a direct request for them.
defined('ROOT_PATH') || exit;

function tool_category_labels(): array
{
    return [
        'node-implementations' => 'Node Implementations',
        'node-management' => 'Node Management',
        'node-in-a-box' => 'Node-in-a-Box',
        'network-explorers' => 'Network Explorers',
        'liquidity' => 'Liquidity',
        'monitoring' => 'Monitoring',
    ];
}

function tool_category_order(): array
{
    return [
        'node-implementations',
        'node-management',
        'node-in-a-box',
        'network-explorers',
        'liquidity',
        'monitoring',
    ];
}

function tool_directory(): array
{
    return [
        [
            'name' => 'LND',
            'description' => 'Lightning Network Daemon by Lightning Labs. The most widely deployed Lightning implementation, written in Go.',
            'url' => 'https://github.com/lightningnetwork/lnd',
            'category' => 'node-implementations',
        ],
        [
            'name' => 'Core Lightning',
            'description' => "Blockstream's modular Lightning implementation written in C. Highly extensible with a plugin system.",
            'url' => 'https://github.com/ElementsProject/lightning',
            'category' => 'node-implementations',
        ],
        [
            'name' => 'Eclair',
            'description' => "ACINQ's Lightning implementation written in Scala. Powers the Phoenix wallet and ACINQ's routing node.",
            'url' => 'https://github.com/ACINQ/eclair',
            'category' => 'node-implementations',
        ],
        [
            'name' => 'LDK',
            'description' => 'Lightning Development Kit by Spiral. A flexible library for building custom Lightning-enabled applications.',
            'url' => 'https://lightningdevkit.org/',
            'category' => 'node-implementations',
        ],
        [
            'name' => 'ThunderHub',
            'description' => 'Full-featured Lightning node manager with a clean web interface. Supports LND with channel, payment, and forwarding management.',
            'url' => 'https://thunderhub.io/',
            'category' => 'node-management',
        ],
        [
            'name' => 'Ride The Lightning',
            'description' => 'Feature-rich web interface for managing LND and Core Lightning nodes. Supports channel management, payments, and routing.',
            'url' => 'https://github.com/Ride-The-Lightning/RTL',
            'category' => 'node-management',
        ],
        [
            'name' => 'Lightning Terminal',
            'description' => 'Lightning Labs browser-based tool for node management, liquidity operations, and channel optimization.',
            'url' => 'https://terminal.lightning.engineering/',
            'category' => 'node-management',
        ],
        [
            'name' => 'Umbrel',
            'description' => 'Personal server OS for self-hosting Bitcoin, Lightning, and dozens of other apps with a beautiful web interface.',
            'url' => 'https://umbrel.com/',
            'category' => 'node-in-a-box',
        ],
        [
            'name' => 'Start9',
            'description' => 'Sovereign computing platform focused on privacy and self-hosting. Runs Bitcoin, Lightning, and a growing app marketplace.',
            'url' => 'https://start9.com/',
            'category' => 'node-in-a-box',
        ],
        [
            'name' => 'RaspiBlitz',
            'description' => 'DIY Bitcoin and Lightning node on a Raspberry Pi. Highly customizable with a terminal-based setup and web dashboard.',
            'url' => 'https://raspiblitz.org/',
            'category' => 'node-in-a-box',
        ],
        [
            'name' => 'myNode',
            'description' => 'Easy-to-use Bitcoin and Lightning node with a web interface. Available as software or pre-built hardware.',
            'url' => 'https://mynodebtc.com/',
            'category' => 'node-in-a-box',
        ],
        [
            'name' => 'Amboss',
            'description' => 'Lightning Network explorer and analytics platform. Features node rankings, channel maps, and the Magma liquidity marketplace.',
            'url' => 'https://amboss.space/',
            'category' => 'network-explorers',
        ],
        [
            'name' => 'Mempool.space',
            'description' => 'Open-source Bitcoin mempool and blockchain explorer. Includes Lightning network visualization, fee estimation, and transaction tracking.',
            'url' => 'https://mempool.space/',
            'category' => 'network-explorers',
        ],
        [
            'name' => '1ML',
            'description' => 'Lightning Network search and analysis engine. Browse node and channel statistics, rankings, and network metrics.',
            'url' => 'https://1ml.com/',
            'category' => 'network-explorers',
        ],
        [
            'name' => 'LNRouter Graph',
            'description' => 'Lightning Network routing intelligence platform. Visualize network graph topology, analyze routing paths, and optimize node connectivity.',
            'url' => 'https://lnrouter.app/graph',
            'category' => 'network-explorers',
        ],
        [
            'name' => 'LN+',
            'description' => 'Peer-to-peer Lightning channel swap marketplace. Organize triangular swaps and liquidity rings to build balanced channels.',
            'url' => 'https://lightningnetwork.plus/',
            'category' => 'liquidity',
        ],
        [
            'name' => 'Magma',
            'description' => 'Amboss liquidity marketplace for buying and selling Lightning channel capacity with automated management.',
            'url' => 'https://amboss.space/magma',
            'category' => 'liquidity',
        ],
        [
            'name' => 'Loop',
            'description' => 'Lightning Labs submarine swap service. Move funds between on-chain and Lightning to manage channel liquidity.',
            'url' => 'https://lightning.engineering/loop/',
            'category' => 'liquidity',
        ],
        [
            'name' => 'Pool',
            'description' => 'Lightning Labs peer-to-peer marketplace for buying and selling Lightning channel leases.',
            'url' => 'https://lightning.engineering/pool/',
            'category' => 'liquidity',
        ],
        [
            'name' => 'lndg',
            'description' => 'Auto-management and monitoring tool for LND nodes. Features automated rebalancing, fee management, and detailed analytics.',
            'url' => 'https://github.com/cryptosharks131/lndg',
            'category' => 'monitoring',
        ],
        [
            'name' => 'Balance of Satoshis',
            'description' => 'Powerful CLI tool for LND node management. Features rebalancing, accounting, Telegram bot integration, and chain operations.',
            'url' => 'https://github.com/alexbosworth/balanceofsatoshis',
            'category' => 'monitoring',
        ],
    ];
}

function get_community_info(): array
{
    $cached = read_json_cache('community.json', 3600);
    if (is_array($cached) && ($cached['_version'] ?? null) === 2) {
        return $cached;
    }

    $apiKey = (string) app_config('amboss_api_key');
    if ($apiKey === '') {
        return [
            'community' => null,
            'members' => [],
            'error' => 'AMBOSS_API_KEY is not configured.',
        ];
    }

    $communityId = '6d41c0bd-6e39-40a2-a062-a809c2e8c2b5';
    $communityQuery = <<<'GRAPHQL'
query GetCommunity($getCommunityId: String!) {
  getCommunity(id: $getCommunityId) {
    details {
      description
      pubId
    }
    member_count
    member_list
    community_stats {
      total_channels
      total_capacity
    }
  }
}
GRAPHQL;

    $aliasesQuery = <<<'GRAPHQL'
query getNodeAliasBatch($pubkeys: [String!]!) {
  getNodeAliasBatch(pubkeys: $pubkeys) {
    alias
    pub_key
  }
}
GRAPHQL;

    try {
        $communityResponse = amboss_graphql($communityQuery, ['getCommunityId' => $communityId], $apiKey);
        $community = $communityResponse['data']['getCommunity'] ?? null;

        if (!is_array($community)) {
            throw new RuntimeException('Amboss community response was empty.');
        }

        $memberList = $community['member_list'] ?? [];
        $aliasesResponse = amboss_graphql($aliasesQuery, ['pubkeys' => $memberList], $apiKey);
        $members = $aliasesResponse['data']['getNodeAliasBatch'] ?? [];
        if (!is_array($members)) {
            $members = [];
        }

        $statsByPubkey = fetch_member_node_stats(array_values(array_filter(array_map(
            static fn(array $member): string => (string) ($member['pub_key'] ?? ''),
            $members
        ))));

        usort($members, static function (array $a, array $b): int {
            $aAlias = normalize_member_alias((string) ($a['alias'] ?? ''), (string) ($a['pub_key'] ?? ''));
            $bAlias = normalize_member_alias((string) ($b['alias'] ?? ''), (string) ($b['pub_key'] ?? ''));

            return compare_member_aliases($aAlias, $bAlias);
        });

        $result = [
            'community' => [
                'description' => (string) ($community['details']['description'] ?? ''),
                'pubId' => (string) ($community['details']['pubId'] ?? ''),
                'member_list' => $memberList,
                'member_count' => (int) ($community['member_count'] ?? count($memberList)),
                'community_stats' => [
                    'total_channels' => (int) ($community['community_stats']['total_channels'] ?? 0),
                    'total_capacity' => (int) ($community['community_stats']['total_capacity'] ?? 0),
                ],
            ],
            'members' => array_values(array_map(static function (array $member) use ($statsByPubkey): array {
                $pubKey = (string) ($member['pub_key'] ?? '');
                $stats = $statsByPubkey[$pubKey] ?? [];

                return [
                    'alias' => normalize_member_alias((string) ($member['alias'] ?? ''), $pubKey),
                    'pub_key' => $pubKey,
                    'capacity_sats' => (int) ($stats['capacity_sats'] ?? 0),
                    'channels' => (int) ($stats['channels'] ?? 0),
                ];
            }, $members)),
            '_version' => 2,
        ];

        write_json_cache('community.json', $result);
        return $result;
    } catch (Throwable $exception) {
        return [
            'community' => null,
            'members' => [],
            'error' => $exception->getMessage(),
        ];
    }
}

function normalize_member_alias(string $alias, string $pubKey): string
{
    $alias = trim($alias);
    if ($alias !== '') {
        return $alias;
    }

    return $pubKey !== '' ? substr($pubKey, 0, 20) : 'Unknown node';
}

function compare_member_aliases(string $a, string $b): int
{
    $aIsPubkeyLike = is_pubkey_like_alias($a);
    $bIsPubkeyLike = is_pubkey_like_alias($b);

    if ($aIsPubkeyLike !== $bIsPubkeyLike) {
        return $aIsPubkeyLike ? 1 : -1;
    }

    $aClean = strip_alias_decoration($a);
    $bClean = strip_alias_decoration($b);

    static $collator = null;
    static $hasCollator = null;

    if ($hasCollator === null) {
        $hasCollator = class_exists('Collator');
        if ($hasCollator) {
            $collator = new Collator('en_US');
            $collator->setAttribute(Collator::ALTERNATE_HANDLING, Collator::NON_IGNORABLE);
            $collator->setStrength(Collator::SECONDARY);
        }
    }

    if ($hasCollator && $collator instanceof Collator) {
        return $collator->compare($aClean, $bClean);
    }

    return member_alias_sort_bucket($aClean) <=> member_alias_sort_bucket($bClean) ?: strcasecmp($aClean, $bClean);
}

function is_pubkey_like_alias(string $alias): bool
{
    return preg_match('/^[0-9a-f]{16,}$/i', trim($alias)) === 1;
}

function strip_alias_decoration(string $alias): string
{
    $stripped = preg_replace('/[^\p{L}\p{N}\s]/u', '', $alias) ?? $alias;
    $stripped = preg_replace('/\s+/', ' ', $stripped) ?? $stripped;

    return trim($stripped);
}

function member_alias_sort_bucket(string $alias): int
{
    preg_match('/^./u', $alias, $match);
    $first = $match[0] ?? '';

    if ($first === '') {
        return 4;
    }

    if (preg_match('/^[[:punct:]]$/u', $first) === 1 || preg_match('/^[^\p{L}\p{N}]$/u', $first) === 1) {
        return 0;
    }

    if (ctype_digit($first)) {
        return 1;
    }

    return 2;
}

function amboss_graphql(string $query, array $variables, string $apiKey): array
{
    $response = http_json('https://amboss.space/graphql', [
        'method' => 'POST',
        'headers' => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . $apiKey,
        ],
        'body' => json_encode([
            'query' => $query,
            'variables' => $variables,
        ], JSON_UNESCAPED_SLASHES),
        'timeout' => 30,
    ]);

    if (!empty($response['errors'][0]['message'])) {
        throw new RuntimeException((string) $response['errors'][0]['message']);
    }

    return $response;
}

function fetch_member_node_stats(array $pubkeys): array
{
    $pubkeys = array_values(array_unique(array_filter($pubkeys)));
    if ($pubkeys === []) {
        return [];
    }

    $apiKey = (string) app_config('amboss_api_key');
    $stats = [];

    foreach (array_chunk($pubkeys, 25) as $chunk) {
        $definitions = [];
        $fields = [];
        $variables = [];

        foreach ($chunk as $index => $pubkey) {
            $definitions[] = '$p' . $index . ': String!';
            $fields[] = 'n' . $index . ': getNode(pubkey: $p' . $index . ') { graph_info { node { pub_key } channels { num_channels total_capacity } } }';
            $variables['p' . $index] = $pubkey;
        }

        $query = 'query NodeStats(' . implode(', ', $definitions) . ') { ' . implode(' ', $fields) . ' }';

        try {
            $response = amboss_graphql($query, $variables, $apiKey);
        } catch (Throwable $exception) {
            continue;
        }

        foreach (($response['data'] ?? []) as $node) {
            $graphInfo = $node['graph_info'] ?? [];
            $pubKey = (string) ($graphInfo['node']['pub_key'] ?? '');
            if ($pubKey === '') {
                continue;
            }

            $stats[$pubKey] = [
                'channels' => (int) ($graphInfo['channels']['num_channels'] ?? 0),
                'capacity_sats' => (int) ($graphInfo['channels']['total_capacity'] ?? 0),
            ];
        }
    }

    return $stats;
}

function get_btc_price(): array
{
    $cached = read_json_cache('btc-price.json', 60);
    if (is_array($cached)) {
        return $cached;
    }

    $response = http_json('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd', [
        'timeout' => 10,
    ]);

    $usd = $response['bitcoin']['usd'] ?? null;
    if (!is_numeric($usd)) {
        throw new RuntimeException('BTC price response was empty.');
    }

    $result = ['usd' => (float) $usd];
    write_json_cache('btc-price.json', $result);
    return $result;
}

/** Fiat currencies with history from mempool.space; others are scaled from USD at today's cross rate. */
const BTC_HISTORY_NATIVE = ['USD', 'EUR', 'GBP', 'CAD', 'CHF', 'AUD', 'JPY'];

/** Live BTC price in every fiat currency Coinbase lists, plus currency names. */
function get_btc_rates(): array
{
    $cached = read_json_cache('btc-rates.json', 60);
    if (is_array($cached)) {
        return $cached;
    }

    $names = read_json_cache('fiat-names.json', 86400);
    if (!is_array($names) || !$names) {
        $currencies = http_json('https://api.coinbase.com/v2/currencies', ['timeout' => 10]);
        $names = [];
        foreach ($currencies['data'] ?? [] as $currency) {
            if (isset($currency['id'], $currency['name']) && preg_match('/^[A-Z]{3}$/', (string) $currency['id'])) {
                $names[(string) $currency['id']] = (string) $currency['name'];
            }
        }
        if (!$names) {
            throw new RuntimeException('Currency list was empty.');
        }
        write_json_cache('fiat-names.json', $names);
    }

    $response = http_json('https://api.coinbase.com/v2/exchange-rates?currency=BTC', ['timeout' => 10]);
    $rates = [];
    foreach ($response['data']['rates'] ?? [] as $code => $rate) {
        if (isset($names[$code]) && is_numeric($rate) && (float) $rate > 0) {
            $rates[$code] = (float) $rate;
        }
    }
    if (!isset($rates['USD'])) {
        throw new RuntimeException('BTC rates response was empty.');
    }

    ksort($rates);
    $result = [
        'fetchedAt' => time(),
        'rates' => $rates,
        'names' => array_intersect_key($names, $rates),
        'native' => BTC_HISTORY_NATIVE,
    ];
    write_json_cache('btc-rates.json', $result);
    return $result;
}

/**
 * BTC price history for one fiat currency: one point per UTC day since 2010,
 * plus hourly points for the last 8 days. Currencies mempool.space does not
 * track are scaled from USD at today's cross rate and flagged approximate.
 */
function get_btc_price_history(string $currency): array
{
    $currency = strtoupper(trim($currency));
    if (!preg_match('/^[A-Z]{3}$/', $currency)) {
        throw new InvalidArgumentException('Invalid currency.');
    }

    $table = read_json_cache('btc-history.json', 3600);
    if (!is_array($table) || !isset($table['daily'])) {
        $response = http_json('https://mempool.space/api/v1/historical-price', ['timeout' => 30]);
        $prices = $response['prices'] ?? [];
        if (!is_array($prices) || !$prices) {
            throw new RuntimeException('Price history response was empty.');
        }
        usort($prices, static fn (array $a, array $b): int => ($a['time'] ?? 0) <=> ($b['time'] ?? 0));

        $row = static function (array $point): array {
            $out = [(int) $point['time']];
            foreach (BTC_HISTORY_NATIVE as $code) {
                $value = $point[$code] ?? -1;
                $out[] = is_numeric($value) && (float) $value > 0 ? (float) $value : null;
            }
            return $out;
        };

        $daily = [];
        $hourly = [];
        $hourlyFrom = time() - 8 * 86400;
        foreach ($prices as $point) {
            if (!isset($point['time'])) {
                continue;
            }
            $day = intdiv((int) $point['time'], 86400) * 86400;
            $daily[$day] = $row($point);
            $daily[$day][0] = $day;
            if ((int) $point['time'] >= $hourlyFrom) {
                $hourly[] = $row($point);
            }
        }

        $table = ['daily' => array_values($daily), 'hourly' => $hourly];
        write_json_cache('btc-history.json', $table);
    }

    $index = array_search($currency, BTC_HISTORY_NATIVE, true);
    $native = $index !== false;
    $scale = 1.0;
    if (!$native) {
        $rates = get_btc_rates()['rates'];
        if (!isset($rates[$currency])) {
            throw new InvalidArgumentException('Unsupported currency.');
        }
        $scale = $rates[$currency] / $rates['USD'];
    }
    $column = $native ? $index + 1 : 1;

    $pick = static function (array $rows) use ($column, $scale): array {
        $out = [];
        foreach ($rows as $r) {
            if ($r[$column] !== null) {
                $out[] = [$r[0], round($r[$column] * $scale, 6)];
            }
        }
        return $out;
    };

    return [
        'currency' => $currency,
        'approximate' => !$native,
        'daily' => $pick($table['daily']),
        'hourly' => $pick($table['hourly']),
    ];
}

function get_mempool_live(): array
{
    $cached = read_json_cache('mempool-live.json', 20);
    if (is_array($cached)) {
        return $cached;
    }

    $fetchOptional = static function (string $url, int $timeout = 8): ?array {
        try {
            return http_json($url, ['timeout' => $timeout]);
        } catch (Throwable) {
            return null;
        }
    };

    $fees = $fetchOptional('https://mempool.space/api/v1/fees/precise')
        ?? $fetchOptional('https://mempool.space/api/v1/fees/recommended');
    $mempoolBlocks = $fetchOptional('https://mempool.space/api/v1/fees/mempool-blocks') ?? [];
    $mempool = $fetchOptional('https://mempool.space/api/mempool');
    $rawBlocks = $fetchOptional('https://mempool.space/api/v1/blocks') ?? [];
    $difficulty = $fetchOptional('https://mempool.space/api/v1/difficulty-adjustment');
    $prices = $fetchOptional('https://mempool.space/api/v1/prices');
    $blockstreamFees = $fetchOptional('https://blockstream.info/api/fee-estimates', 6);

    if (!is_array($fees) && !is_array($mempool)) {
        throw new RuntimeException('Failed to fetch live mempool data.');
    }

    $blocks = [];
    foreach (array_slice($rawBlocks, 0, 8) as $block) {
        if (!is_array($block)) {
            continue;
        }
        $extras = is_array($block['extras'] ?? null) ? $block['extras'] : [];
        $pool = is_array($extras['pool'] ?? null) ? $extras['pool'] : [];
        $blocks[] = [
            'id' => (string) ($block['id'] ?? ''),
            'height' => (int) ($block['height'] ?? 0),
            'timestamp' => (int) ($block['timestamp'] ?? 0),
            'tx_count' => (int) ($block['tx_count'] ?? 0),
            'size' => (int) ($block['size'] ?? 0),
            'weight' => (int) ($block['weight'] ?? 0),
            'medianFee' => isset($extras['medianFee']) ? (float) $extras['medianFee'] : null,
            'totalFees' => isset($extras['totalFees']) ? (int) $extras['totalFees'] : null,
            'feeRange' => is_array($extras['feeRange'] ?? null) ? $extras['feeRange'] : [],
            'pool' => (string) ($pool['name'] ?? 'Unknown'),
        ];
    }

    $result = [
        'fetchedAt' => time(),
        'fees' => $fees,
        'mempoolBlocks' => array_slice($mempoolBlocks, 0, 8),
        'mempool' => is_array($mempool) ? [
            'count' => (int) ($mempool['count'] ?? 0),
            'vsize' => (int) ($mempool['vsize'] ?? 0),
            'total_fee' => (int) ($mempool['total_fee'] ?? 0),
        ] : null,
        'blocks' => $blocks,
        'difficulty' => $difficulty,
        'prices' => $prices,
        'blockstreamFees' => $blockstreamFees,
    ];

    write_json_cache('mempool-live.json', $result);
    return $result;
}

function get_mempool_history(string $period): array
{
    $allowed = [
        '2h' => ['stats' => '2h', 'blocks' => '24h', 'ttl' => 45, 'blockWindow' => 7200, 'statsWindow' => 0],
        '24h' => ['stats' => '24h', 'blocks' => '24h', 'ttl' => 120, 'blockWindow' => 0, 'statsWindow' => 0],
        '3d' => ['stats' => '1w', 'blocks' => '3d', 'ttl' => 240, 'blockWindow' => 0, 'statsWindow' => 259200],
        '1w' => ['stats' => '1w', 'blocks' => '1w', 'ttl' => 300, 'blockWindow' => 0, 'statsWindow' => 0],
        '1m' => ['stats' => '1m', 'blocks' => '1m', 'ttl' => 600, 'blockWindow' => 0, 'statsWindow' => 0],
        '3m' => ['stats' => '3m', 'blocks' => '3m', 'ttl' => 900, 'blockWindow' => 0, 'statsWindow' => 0],
        '1y' => ['stats' => '1y', 'blocks' => '1y', 'ttl' => 1800, 'blockWindow' => 0, 'statsWindow' => 0],
    ];

    if (!isset($allowed[$period])) {
        throw new InvalidArgumentException('Unsupported period: ' . $period);
    }

    $cfg = $allowed[$period];
    $cacheName = 'mempool-history-' . $period . '.json';
    $cached = read_json_cache($cacheName, $cfg['ttl']);
    if (is_array($cached)) {
        return $cached;
    }

    $rawStats = [];
    try {
        $rawStats = http_json('https://mempool.space/api/v1/statistics/' . $cfg['stats'], ['timeout' => 12]);
    } catch (Throwable) {
        $rawStats = [];
    }

    $rawBlockFees = [];
    try {
        $rawBlockFees = http_json('https://mempool.space/api/v1/mining/blocks/fee-rates/' . $cfg['blocks'], ['timeout' => 12]);
    } catch (Throwable) {
        $rawBlockFees = [];
    }

    if ($rawStats === [] && $rawBlockFees === []) {
        throw new RuntimeException('Failed to fetch historical mempool data.');
    }

    $now = time();
    $stats = [];
    foreach ($rawStats as $row) {
        if (!is_array($row) || !isset($row['added'])) {
            continue;
        }
        $added = (int) $row['added'];
        if ($cfg['statsWindow'] > 0 && $added < ($now - $cfg['statsWindow'])) {
            continue;
        }
        $stats[] = [
            'added' => $added,
            'count' => (float) ($row['count'] ?? 0),
            'vbytes_per_second' => (float) ($row['vbytes_per_second'] ?? 0),
            'min_fee' => (float) ($row['min_fee'] ?? 0),
            'vsizes' => is_array($row['vsizes'] ?? null) ? $row['vsizes'] : [],
        ];
    }
    usort($stats, static fn (array $a, array $b): int => $a['added'] <=> $b['added']);

    $blockFees = [];
    foreach ($rawBlockFees as $row) {
        if (!is_array($row) || !isset($row['timestamp'])) {
            continue;
        }
        $ts = (int) $row['timestamp'];
        if ($cfg['blockWindow'] > 0 && $ts < ($now - $cfg['blockWindow'])) {
            continue;
        }
        $blockFees[] = [
            'avgHeight' => (int) ($row['avgHeight'] ?? 0),
            'timestamp' => $ts,
            'avgFee_10' => (float) ($row['avgFee_10'] ?? 0),
            'avgFee_25' => (float) ($row['avgFee_25'] ?? 0),
            'avgFee_50' => (float) ($row['avgFee_50'] ?? 0),
            'avgFee_75' => (float) ($row['avgFee_75'] ?? 0),
            'avgFee_90' => (float) ($row['avgFee_90'] ?? 0),
        ];
    }
    usort($blockFees, static fn (array $a, array $b): int => $a['timestamp'] <=> $b['timestamp']);

    $result = [
        'period' => $period,
        'fetchedAt' => $now,
        'stats' => $stats,
        'blockFees' => $blockFees,
    ];

    write_json_cache($cacheName, $result);
    return $result;
}
