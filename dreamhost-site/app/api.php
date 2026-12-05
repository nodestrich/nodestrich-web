<?php
declare(strict_types=1);

// These files are loaded by app/bootstrap.php; refuse a direct request for them.
defined('ROOT_PATH') || exit;

function handle_api(string $path): void
{
    if ($path === '/api/search') {
        $query = trim((string) ($_GET['q'] ?? ''));
        if ($query === '') {
            send_json([]);
            return;
        }

        $results = array_map(static function (array $item): array {
            return [
                'slug' => $item['slug'],
                'title' => $item['title'],
                'description' => $item['description'],
                'category' => $item['category'],
                'tags' => $item['tags'],
            ];
        }, search_content($query));

        send_json($results);
        return;
    }

    if ($path === '/api/community') {
        $data = get_community_info();
        send_json($data, isset($data['error']) ? 500 : 200);
        return;
    }

    if ($path === '/api/btc-price') {
        try {
            send_json(get_btc_price());
        } catch (Throwable $exception) {
            send_json(['error' => 'Failed to fetch BTC price'], 500);
        }
        return;
    }

    if ($path === '/api/btc-rates') {
        try {
            send_json(get_btc_rates());
        } catch (Throwable $exception) {
            send_json(['error' => 'Failed to fetch BTC rates'], 502);
        }
        return;
    }

    if ($path === '/api/btc-history') {
        try {
            $history = get_btc_price_history((string) ($_GET['currency'] ?? 'USD'));
            if (($_GET['span'] ?? '') === 'hourly') {
                unset($history['daily']); // the homepage strip only needs the last few days
            }
            send_json($history);
        } catch (InvalidArgumentException $exception) {
            send_json(['error' => $exception->getMessage()], 400);
        } catch (Throwable $exception) {
            send_json(['error' => 'Failed to fetch price history'], 502);
        }
        return;
    }

    if ($path === '/api/mempool') {
        $type = trim((string) ($_GET['type'] ?? 'live'));
        try {
            if ($type === 'history') {
                $period = trim((string) ($_GET['period'] ?? '24h'));
                send_json(get_mempool_history($period));
                return;
            }

            send_json(get_mempool_live());
        } catch (InvalidArgumentException $exception) {
            send_json(['error' => $exception->getMessage()], 400);
        } catch (Throwable $exception) {
            send_json(['error' => 'Failed to fetch mempool data'], 502);
        }
        return;
    }

    send_json(['error' => 'Not found'], 404);
}
