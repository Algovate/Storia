/**
 * Load all video adapters (side-effect: each module registers via registerAdapter).
 * Import this once where adapters are needed (video handler, queue, contextBuilder).
 * Add new adapters here when introducing a new model.
 */

import './localAdapter';
import './volcengineAdapter';
import './sora2Adapter';
import './gptproto';
import './yunwu';
import './alibabaAdapter';
import './apimart/apimartSora2Adapter';
import './apimart/apimartWan26Adapter';
import './apimart/apimartVeo3Adapter';
import './apimart/apimartHailuoAdapter';
import './apimart/apimartSeedanceAdapter';
import './apimart/apimartDoubaoAdapter';
import './yunwu/runwayAdapter';
import './yunwu/runwayAdapter';
import './yunwu/veoAdapter';
import './tencentAdapter';
import './jimengAdapter';
